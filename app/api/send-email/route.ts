import { msg } from '@/lib/i18n/core'
import { sendGuard } from '@/lib/send-guard'
import { confirmedKeys } from '@/lib/pricing/expired-prices'
import { expiredGate } from '@/lib/pricing/expired-check'
import { NextResponse } from 'next/server'
import { previewResponse } from '@/lib/email/email-preview'
import { generateEmailTemplate } from '@/lib/email/itinerary-email'
import { messageWording } from '@/lib/itineraries/language'
import { sayer } from '@/lib/itineraries/wording'
import { formatCurrency } from '@/lib/currency'
import { currencyDecimals } from '@/lib/currency-totals'
import { contractDepositPercent, contractSettingsFromTenant } from '@/lib/contract-terms'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { appRedirectBase } from '@/lib/oauth-config'
import { sendQuoteEmail } from '@/lib/quotes/send-quote'
import { latestClientQuote } from '@/lib/quotes/trip-quote'
import { roleDenied } from '@/lib/api-role-gate'
import { sendMail } from '@/lib/email-send'
import { resolveSender } from '@/lib/tenant-email-domain'
import { checkAmountDeliverable } from '@/lib/pricing-guards'
import { effectiveItineraryTotal } from '@/lib/itinerary-client-total'
import { loadItineraryCompleteness } from '@/lib/pricing/itinerary-completeness'
import { allowsIncomplete, gapRefusal } from '@/lib/pricing/quote-completeness'

async function handle(request: Request, preview: boolean) {
  // Staff only, and a per-person and per-company ceiling (lib/send-guard);
  // a preview sends nothing, so it does not count.
  const sendGate = preview ? null : await sendGuard('email')
  if (sendGate) return sendGate
  try {
    // Authenticated users only — this route sends mail through the company
    // mailbox, so it must never be callable anonymously.
    const auth = await requireAuth()
    if (auth.error !== null) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
    }
    // Staff only, like the quote and supplier-document sends: this emails a
    // client under the company's name and domain, which a viewer must not do.
    const denied = roleDenied(auth.role, 'staff')
    if (denied) return denied

    // Who the client should see, and where their reply should land. This route
    // hardcoded one operator's name and BCC'd a single Gmail mailbox, which is
    // wrong in a multi-tenant product: every tenant's clients saw the same
    // sender. Resend sends from a verified platform domain, so replyTo is what
    // actually routes a client's reply back to the operator.
    const { data: tenant } = await auth.supabase!
      .from('tenants')
      .select('company_name, contact_email, company_phone, company_website, email_domain, email_from_local, email_domain_status, deposit_percent')
      .eq('id', auth.tenant_id!)
      .maybeSingle()

    const { itineraryId, clientName, clientEmail, pdfBase64, allow_incomplete, confirm_expired, breakdown } = await request.json()

    if (!clientEmail) {
      return NextResponse.json(
        { success: false, error: msg('Client email is required') },
        { status: 400 }
      )
    }
    if (!itineraryId) {
      return NextResponse.json(
        { success: false, error: 'itineraryId is required' },
        { status: 400 }
      )
    }

    // The price, currency, code and trip name come from the DATABASE, never the
    // request. The page used to send totalCost as a string (toFixed(2)), which
    // the gate below rejects — every itinerary email failed with 422 — and a
    // browser-supplied total could put any figure in front of a client.
    const { data: itinerary } = await auth.supabase!
      .from('itineraries')
      .select('id, itinerary_code, trip_name, client_name, currency, total_cost, margin_percent, sale')
      .eq('id', itineraryId)
      .eq('tenant_id', auth.tenant_id!)
      .maybeSingle()

    if (!itinerary) {
      return NextResponse.json(
        { success: false, error: msg('Itinerary not found') },
        { status: 404 }
      )
    }

    const { data: days, error: daysError } = await auth.supabase!
      .from('itinerary_days')
      .select('id')
      .eq('itinerary_id', itinerary.id)
    const dayIds = (days || []).map(d => d.id)
    const { data: services, error: servicesError } = dayIds.length
      ? await auth.supabase!
          .from('itinerary_services')
          .select('total_cost, client_price, markup_percent')
          .in('itinerary_day_id', dayIds)
      : { data: [], error: null }

    // A failed read must not become a smaller total (silent-empty is the enemy).
    if (daysError || servicesError) {
      return NextResponse.json(
        { success: false, error: msg('Could not read the itinerary services') },
        { status: 500 }
      )
    }

    const totalCost = effectiveItineraryTotal(itinerary, services || [])
    const currency = itinerary.currency ?? ''
    const itineraryCode = itinerary.itinerary_code
    const tripName = itinerary.trip_name ?? ''
    const recipientName = clientName || itinerary.client_name || ''

    // Every service must have a price before this reaches a client. A service
    // with no rate and no cost is a gap: filling it in on the itinerary clears
    // it. Fails CLOSED — a database error refuses rather than reading as
    // complete (lib/pricing/itinerary-completeness.ts).
    const itineraryLines = await loadItineraryCompleteness(auth.supabase!, itineraryId, auth.tenant_id)
    if (!itineraryLines.ok) {
      return NextResponse.json(
        { success: false, error: itineraryLines.error },
        { status: itineraryLines.status }
      )
    }
    const refused = gapRefusal(itineraryLines.completeness, allowsIncomplete(allow_incomplete), { of: 'This trip has', hint: 'Add the costs on the itinerary, or send it anyway.' })
    if (refused) return NextResponse.json(refused, { status: 422 })
    const confirmExpired = confirmedKeys(confirm_expired)
    // A preview sends nothing, so it does not ask.
    const expired = preview ? null : await expiredGate(createAdminClient() as never, auth.tenant_id!, { itinerary_id: itineraryId }, { userId: auth.user!.id, confirmed: confirmExpired })
    if (expired) return NextResponse.json(expired.json, { status: expired.status })

    // Itinerary email with PDF — output gate (harness Layer 2): never email a
    // non-deliverable price.
    const priceCheck = checkAmountDeliverable(totalCost, { currency })
    if (!priceCheck.ok) {
      return NextResponse.json(
        { success: false, error: msg('Itinerary price is not deliverable'), violations: priceCheck.violations },
        { status: 422 }
      )
    }

    const pdfName = `${itineraryCode}_${recipientName.replace(/\s+/g, '_')}.pdf`

    // The trip has a client quote: send that quote, with the link to its page
    // and the PDF, as the WhatsApp button does (app/api/whatsapp/send-quote).
    // The client used to get the PDF with no page to open. The price is the
    // quote's, so the email and the page behind it always agree.
    const quote = await latestClientQuote(createAdminClient() as never, auth.tenant_id!, itineraryId)
    if (quote) {
      const sent = await sendQuoteEmail(createAdminClient() as never, {
        tenantId: auth.tenant_id!,
        type: 'b2c',
        id: quote.id,
        to: clientEmail,
        toName: recipientName,
        parts: 'both',
        keepLink: true,
        appBase: appRedirectBase(process.env.NEXT_PUBLIC_APP_URL, request.url),
        sentBy: auth.user!.id,
        allowIncomplete: allowsIncomplete(allow_incomplete),
        confirmExpired,
        // The page makes the PDF when it sends; a preview only names it.
        tripPdf: pdfBase64 || preview ? { filename: pdfName, base64: pdfBase64 || '', total: totalCost, currency } : null,
        copyCompany: true,
        preview,
      })
      if (!sent.ok || preview) return NextResponse.json(sent.json, { status: sent.status })
      return NextResponse.json({ ...sent.json, message: `Quote ${quote.quote_number} emailed with its page link and the PDF` })
    }

    // No client quote (a partner's trip, say): the PDF alone.
    // In the customer's language when the PDF is (every sentence approved).
    const wording = await messageWording(createAdminClient() as never, auth.tenant_id!, itinerary.id, breakdown === true)
    const { phrase, say, money } = sayer(wording)
    // Generate email HTML
    const emailHtml = generateEmailTemplate(
      recipientName,
      itineraryCode,
      say(tripName),
      // ¥450,000, not "JPY 450000.00".
      wording ? money(totalCost, currency) : formatCurrency(totalCost, currency, { decimals: currencyDecimals(currency) }),
      {
        company: tenant?.company_name || '',
        email: tenant?.contact_email || '',
        phone: tenant?.company_phone || '',
        website: tenant?.company_website || '',
      },
      // The deposit the operator asks for (Settings → Organization).
      contractDepositPercent(contractSettingsFromTenant(tenant)),
      wording,
    )

    const subject = phrase('Your Tour Itinerary - {trip} ({code})', { trip: say(tripName), code: itineraryCode })
    if (preview) {
      return previewResponse({ to: clientEmail, bcc: tenant?.contact_email || undefined, subject, html: emailHtml, attachments: [pdfName] })
    }

    const result = await sendMail({
      to: clientEmail,
      ...(tenant?.contact_email
        ? { bcc: tenant.contact_email, replyTo: tenant.contact_email }
        : {}),
      from: resolveSender(tenant, process.env.RESEND_FROM_EMAIL || '').from,
      subject,
      html: emailHtml,
      attachments: pdfBase64 ? [{
        filename: pdfName,
        content: pdfBase64,
        encoding: 'base64'
      }] : []
    })

    if (!result.success) {
      if (result.authError) {
        return NextResponse.json(
          {
            success: false,
            error: msg('Email is not configured.'),
            details:
              'Set RESEND_API_KEY and RESEND_FROM_EMAIL, and verify the sending domain in Resend.'
          },
          { status: 401 }
        )
      }
      return NextResponse.json(
        { success: false, error: msg('Failed to send email'), message: result.error },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      messageId: result.messageId,
      message: 'Email sent with the PDF only: this trip has no client quote, so there is no page to link to'
    })

  } catch (error) {
    console.error('Error sending email:', error)
    return NextResponse.json(
      {
        success: false,
        error: msg('Failed to send email'),
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  return handle(request, false)
}

/** The same email, not sent (lib/email/email-preview). */
export async function PUT(request: Request) {
  return handle(request, true)
}
