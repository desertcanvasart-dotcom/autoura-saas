import { msg } from '@/lib/i18n/core'
import { tripPartyText } from '@/lib/quotes/quote-travellers'
import { confirmedKeys } from '@/lib/pricing/expired-prices'
import { expiredGate } from '@/lib/pricing/expired-check'
import { sendGuard } from '@/lib/send-guard'
// ============================================
// API: SEND QUOTE VIA WHATSAPP
// ============================================

import { formatMoney } from '@/lib/currency-totals'
import { messageWording } from '@/lib/itineraries/language'
import { sayer } from '@/lib/itineraries/wording'
import { NextRequest, NextResponse } from 'next/server'
import { loadItineraryCompleteness } from '@/lib/pricing/itinerary-completeness'
import { allowsIncomplete, gapRefusal } from '@/lib/pricing/quote-completeness'
import { loadSenderTenant } from '@/lib/sender-tenant'
import { sendWhatsAppMessage } from '@/lib/whatsapp'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { costsDenied } from '@/lib/api-role-gate'
import { appRedirectBase } from '@/lib/oauth-config'
import { sendQuoteWhatsApp } from '@/lib/quotes/send-quote'
import { latestClientQuote } from '@/lib/quotes/trip-quote'
import { checkAmountDeliverable } from '@/lib/pricing-guards'
import { effectiveItineraryTotal } from '@/lib/itinerary-client-total'

export async function POST(request: NextRequest) {
  // Staff only, and a per-person and per-company ceiling (lib/send-guard).
  const sendGate = await sendGuard('messaging')
  if (sendGate) return sendGate
  try {
    // Require authentication - sends WhatsApp messages (costs money)
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }
    const hidden = costsDenied(authResult.role)
    if (hidden) return hidden

    const { supabase } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }

    const body = await request.json()

    const { itineraryId } = body

    if (!itineraryId) {
      return NextResponse.json(
        { success: false, error: 'Itinerary ID is required' },
        { status: 400 }
      )
    }
    const { data: itinerary, error: dbError } = await supabase
      .from('itineraries')
      .select('*')
      .eq('id', itineraryId)
      .single()

    if (dbError || !itinerary) {
      console.error('❌ Database error:', dbError)
      return NextResponse.json(
        { success: false, error: msg('Itinerary not found') },
        { status: 404 }
      )
    }

    // Every service must have a price before this reaches a client. A service
    // with no rate and no cost is a gap: filling it in on the itinerary clears
    // it. Fails CLOSED — a database error refuses rather than reading as
    // complete (lib/pricing/itinerary-completeness.ts).
    const itineraryLines = await loadItineraryCompleteness(supabase, itineraryId, authResult.tenant_id)
    if (!itineraryLines.ok) {
      return NextResponse.json(
        { success: false, error: itineraryLines.error },
        { status: itineraryLines.status }
      )
    }
    const refused = gapRefusal(itineraryLines.completeness, allowsIncomplete(body?.allow_incomplete), { of: 'This trip has', hint: 'Add the costs on the itinerary, or send it anyway.' })
    if (refused) return NextResponse.json(refused, { status: 422 })
    const confirmExpired = confirmedKeys(body?.confirm_expired)
    const expired = await expiredGate(createAdminClient() as never, authResult.tenant_id!, { itinerary_id: itineraryId }, { userId: authResult.user!.id, confirmed: confirmExpired })
    if (expired) return NextResponse.json(expired.json, { status: expired.status })

    // The recipient is the trip's client, never a number the request names.
    const clientPhone = itinerary.client_phone
    const clientName = itinerary.client_name
    if (!clientPhone) {
      return NextResponse.json(
        { success: false, error: msg('Client phone number is required') },
        { status: 400 }
      )
    }

    // Mark the trip sent — only one still being quoted. Re-sending the quote
    // for a confirmed (or later) trip moved it back to "sent".
    const markTripSent = async () => {
      if (itinerary.status && itinerary.status !== 'draft') return
      const { error: statusError } = await supabase
        .from('itineraries')
        .update({ status: 'sent', updated_at: new Date().toISOString() })
        .eq('id', itineraryId)
        .eq('tenant_id', authResult.tenant_id)
      if (statusError) console.error('send-quote: status not updated:', statusError.message)
    }

    // The trip has a client quote: send that quote, with the link to its page.
    // The client used to get a short summary with nothing to open. Its price
    // is the quote's, so the message and the page behind it always agree.
    const quote = await latestClientQuote(createAdminClient() as never, authResult.tenant_id!, itineraryId)
    if (quote) {
      const sent = await sendQuoteWhatsApp(createAdminClient() as never, {
        tenantId: authResult.tenant_id!,
        type: 'b2c',
        id: quote.id,
        to: clientPhone,
        toName: clientName,
        parts: 'page',
        keepLink: true,
        appBase: appRedirectBase(process.env.NEXT_PUBLIC_APP_URL, request.url),
        sentBy: authResult.user!.id,
        allowIncomplete: allowsIncomplete(body?.allow_incomplete),
        confirmExpired,
      })
      if (!sent.ok) return NextResponse.json(sent.json, { status: sent.status })
      await markTripSent()
      return NextResponse.json({
        ...sent.json,
        message: `Quote ${quote.quote_number} sent via WhatsApp with its page link, at ${formatMoney(Number(quote.selling_price), quote.currency || 'EUR')}${sent.json.warning ? `. ${sent.json.warning}` : ''}`,
      })
    }

    // The total the itinerary page and the client email show (the services'
    // client prices). The stored total_cost is a cache that is often 0.
    const { data: days, error: daysError } = await supabase
      .from('itinerary_days')
      .select('id')
      .eq('itinerary_id', itinerary.id)
    const dayIds = (days || []).map((d: { id: string }) => d.id)
    const { data: services, error: servicesError } = dayIds.length
      ? await supabase.from('itinerary_services').select('total_cost, client_price, markup_percent').in('itinerary_day_id', dayIds)
      : { data: [], error: null }
    if (daysError || servicesError) {
      return NextResponse.json({ success: false, error: msg('Could not read the itinerary services') }, { status: 500 })
    }
    const total = effectiveItineraryTotal(itinerary, services || [])

    // Output gate (harness Layer 2): never send a non-deliverable price.
    const priceCheck = checkAmountDeliverable(total, { currency: itinerary.currency })
    if (!priceCheck.ok) {
      return NextResponse.json(
        { success: false, error: msg('Quote price is not deliverable'), violations: priceCheck.violations },
        { status: 422 }
      )
    }

    // A null date would render as 1 Jan 1970 in the client message.
    if (!itinerary.start_date || !itinerary.end_date) {
      return NextResponse.json(
        { success: false, error: msg('Itinerary is missing start or end date') },
        { status: 422 }
      )
    }

    // Identity comes from the TENANT, not env vars: BUSINESS_NAME was one
    // global value defaulting to Travel2Egypt, so every other tenant's quote
    // messages carried the wrong company. Blank fields are omitted downstream.
    const senderTenant = await loadSenderTenant(authResult.tenant_id)
    const businessName = senderTenant?.company_name || ''
    const businessEmail = senderTenant?.contact_email || ''
    const businessWebsite = senderTenant?.company_website || ''

    // In the customer's language once the itinerary is approved in it.
    const { phrase, say, party, money, locale } = sayer(await messageWording(createAdminClient() as never, authResult.tenant_id!, itineraryId))

    // Format dates
    const startDate = new Date(itinerary.start_date).toLocaleDateString(locale, {
      day: 'numeric', month: 'long', year: 'numeric'
    })
    const endDate = new Date(itinerary.end_date).toLocaleDateString(locale, {
      day: 'numeric', month: 'long', year: 'numeric'
    })

    // Build message
    const message = (businessName ? `🌟 *${businessName}* 🌟\n\n` : '') +
      `${phrase('Dear {name},', { name: clientName || itinerary.client_name || '' })}\n\n` +
      `${phrase('Thank you for your interest in travelling with us!')}\n\n` +
      `📋 *${phrase('Your Tour Quote')}*\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `🎯 *${phrase('Tour:')}* ${itinerary.trip_name ? say(itinerary.trip_name) : phrase('Your tour')}\n` +
      `📅 *${phrase('Dates:')}* ${startDate} - ${endDate}\n` +
      `👥 *${phrase('Travelers:')}* ${party(tripPartyText({ ...itinerary, num_adults: itinerary.num_adults || 1 }) ?? `${itinerary.num_adults || 1} adult${(itinerary.num_adults || 1) > 1 ? 's' : ''}`)}\n` +
      `💰 *${phrase('Total Cost:')}* ${money(total, itinerary.currency || 'EUR')}\n\n` +
      // No fixed "What's Included" list: it promised a guide, entrance fees,
      // meals and pickups whatever the trip held.
      `💳 *${phrase('Ready to Book?')}*\n` +
      `${phrase('Reply to this message or contact us:')}\n` +
      (businessEmail ? `📧 ${businessEmail}\n` : '') +
      (businessWebsite ? `🌐 ${businessWebsite}\n` : '') + '\n' +
      `${phrase('We look forward to creating unforgettable memories with you!')} ✨\n\n` +
      `${phrase('Best regards,')}\n${businessName ? phrase('{company} Team', { company: businessName }) : phrase('Your travel team')}`



    // Send message (text only - no PDF attachment)
    const result = await sendWhatsAppMessage({
      chat: 'save',
      // A local number takes this tenant's country code (lib/whatsapp).
      tenantId: authResult.tenant_id,
      to: clientPhone,
      body: message
    })

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      )
    }

    await markTripSent()

    return NextResponse.json({
      success: true,
      messageId: result.messageId,
      message: 'Quote sent successfully via WhatsApp'
    })

  } catch (error: any) {
    console.error('❌ Error sending quote:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}