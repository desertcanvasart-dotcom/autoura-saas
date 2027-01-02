import { msg } from '@/lib/i18n/core'
import { sendGuard } from '@/lib/send-guard'
import { gateRole } from '@/lib/api-role-gate'
import { serverPdfFontFor } from '@/lib/pdf/jspdf-font-server'
import { documentLanguage } from '@/lib/customer-language/document-language-server'
import { documentMessage } from '@/lib/customer-language/document-message-words'
import type { CustomerLanguage } from '@/lib/customer-language/languages'
import { NextRequest, NextResponse } from 'next/server'
import { loadSenderTenant, type SenderTenant } from '@/lib/sender-tenant'
import { sendWhatsAppMessage } from '@/lib/whatsapp'
import { requireAuth } from '@/lib/supabase-server'
import { uploadShareablePdf } from '@/lib/storage/shareable-pdf'
import { createClient } from '@supabase/supabase-js'
import { ownWords } from '@/lib/pdf/jspdf-font'
import { generateInvoicePDF } from '@/lib/invoice-pdf-generator'
import { checkAmountDeliverable } from '@/lib/pricing-guards'
import { identityFromTenant, fetchLogoDataUrl } from '@/lib/company-identity'
import { checkPublicHttpUrl } from '@/lib/ssrf-guard'

// The invoice PDF a customer receives on WhatsApp is the SAME document the
// app downloads (lib/invoice-pdf-generator.ts) on the agency's letterhead —
// it was a separate, plainer pdf-lib layout with a one-line footer.
async function invoicePdfBytes(invoice: any, senderTenant: SenderTenant | null, language: CustomerLanguage): Promise<Uint8Array> {
  // SSRF: validate the tenant logo URL before the server fetches it.
  const logoUrl = senderTenant?.logo_url
  const logoDataUrl = logoUrl && (await checkPublicHttpUrl(logoUrl)).ok
    ? await fetchLogoDataUrl(logoUrl)
    : undefined
  const company = { ...identityFromTenant(senderTenant), logoDataUrl }
  // The letterhead's own text (address, footer, tagline) counts too: a
  // Japanese address was drawn in Helvetica when only the invoice was checked.
  const pdf = generateInvoicePDF(invoice, company, await serverPdfFontFor(invoice, identityFromTenant(senderTenant), ownWords(language)), language)
  return new Uint8Array(pdf.output('arraybuffer'))
}

export async function POST(request: NextRequest) {
  // Staff only, and a per-person and per-company ceiling (lib/send-guard).
  const sendGate = await sendGuard('messaging')
  if (sendGate) return sendGate
  // Viewers read nothing here and change nothing; deletes and the
  // finance-only areas are for managers and admins (lib/api-role-gate).
  const roleGate = await gateRole('staff')
  if (roleGate) return roleGate

  try {
    // Require authentication - sends WhatsApp messages (costs money)
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }

    const { supabase } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { invoiceId } = body



    if (!invoiceId) {
      return NextResponse.json(
        { success: false, error: msg('Invoice ID is required') },
        { status: 400 }
      )
    }

    // Use admin client for storage operations only (authenticated supabase for queries)
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Get invoice
    const { data: invoice, error: invoiceError } = await supabase
      .from('invoices')
      .select('*')
      .eq('id', invoiceId)
      .single()

    if (invoiceError || !invoice) {
      return NextResponse.json(
        { success: false, error: `Invoice not found: ${invoiceError?.message || 'No data'}` },
        { status: 404 }
      )
    }

    // Output gate (harness Layer 2): never send an invoice with a non-deliverable total.
    const priceCheck = checkAmountDeliverable(invoice.total_amount, { currency: invoice.currency })
    if (!priceCheck.ok) {
      return NextResponse.json(
        { success: false, error: msg('Invoice total is not deliverable'), violations: priceCheck.violations },
        { status: 422 }
      )
    }

    // Get client phone
    let clientPhone = null
    if (invoice.client_id) {
      const { data: client } = await supabase
        .from('clients')
        .select('phone')
        .eq('id', invoice.client_id)
        .single()
      clientPhone = client?.phone
    }

    if (!clientPhone && invoice.itinerary_id) {
      const { data: itinerary } = await supabase
        .from('itineraries')
        .select('client_phone')
        .eq('id', invoice.itinerary_id)
        .single()
      clientPhone = itinerary?.client_phone
    }

    if (!clientPhone) {
      return NextResponse.json(
        { success: false, error: msg('Client phone number not found. Please add phone to client profile.') },
        { status: 400 }
      )
    }

    // Generate PDF

    const senderTenant = await loadSenderTenant(authResult.tenant_id)
    // The customer receives it SENT — the status flips to 'sent' below, after
    // the PDF was built, so a draft went out stamped "DRAFT".
    const language = await documentLanguage(supabase, authResult.tenant_id, { clientId: invoice.client_id, itineraryId: invoice.itinerary_id })
    const pdfBytes = await invoicePdfBytes(
      { ...invoice, status: invoice.status === 'draft' ? 'sent' : invoice.status },
      senderTenant,
      language
    )

    // Upload to Supabase Storage (use admin client for storage)

    // Private bucket + signed link (lib/storage/shareable-pdf.ts): the old
    // `documents` bucket never existed, and a public link would expose it.
    const shared = await uploadShareablePdf(supabaseAdmin, {
      tenantId: authResult.tenant_id,
      kind: 'invoices',
      fileName: `invoice-${invoice.invoice_number}-${Date.now()}.pdf`,
      bytes: pdfBytes,
    })
    if (!shared.ok) {
      console.error('❌ Upload error:', shared.error)
      throw new Error(shared.error)
    }
    const pdfUrl = shared.url


    const businessName = senderTenant?.company_name || ''
    const businessEmail = senderTenant?.contact_email || ''

    const text = documentMessage(language)
    const { w, fill } = text
    const longDate = { day: 'numeric', month: 'long', year: 'numeric' } as const
    const issueDate = text.date(invoice.issue_date, longDate)
    // No due date: the terms on the invoice say when — never "On Arrival".
    const dueDate = invoice.due_date ? text.date(invoice.due_date, longDate) : w.dueByTerms

    const typeLabel = invoice.invoice_type === 'deposit'
      ? fill(w.depositType, { p: invoice.deposit_percent ?? 0 })
      : invoice.invoice_type === 'final'
        ? w.finalType
        : w.invoiceLine

    const message = (businessName ? `📄 *${businessName}* 📄\n\n` : '') +
      `${fill(w.dear, { name: invoice.client_name })}\n\n` +
      `${w.invoiceAttached}\n\n` +
      `🧾 *${typeLabel}*\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `📋 *${w.invoiceLine}:* ${invoice.invoice_number}\n` +
      `📅 *${w.issueDate}* ${issueDate}\n` +
      `⏰ *${w.dueDate}* ${dueDate}\n\n` +
      `💰 *${w.balanceDue} ${text.money(invoice.balance_due ?? 0, invoice.currency ?? 'EUR')}*\n\n` +
      (businessEmail ? `${w.questions}\n📧 ${businessEmail}\n\n` : '') +
      `${w.thankYou} 🙏\n${businessName ? fill(w.team, { company: businessName }) : w.yourTeam}`



    const result = await sendWhatsAppMessage({
      chat: 'save',
      // A local number takes this tenant's country code (lib/whatsapp).
      tenantId: authResult.tenant_id,
      to: clientPhone,
      body: message,
      mediaUrl: pdfUrl
    })

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: result.code ? 409 : 500 }
      )
    }

    // Update invoice status
    if (invoice.status === 'draft') {
      await supabase
        .from('invoices')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString()
        })
        .eq('id', invoiceId)
    }



    return NextResponse.json({
      success: true,
      messageId: result.messageId,
      pdfUrl: pdfUrl,
      message: 'Invoice sent successfully via WhatsApp with PDF'
    })

  } catch (error: any) {
    console.error('❌ Error:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}