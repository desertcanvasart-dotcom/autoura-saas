import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { isValidQuoteToken } from '@/lib/quotes/quote-link'
import { loadQuoteLink } from '@/lib/quotes/quote-page-data'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'
import { loadBookedTrip } from '@/lib/trip-page/booked'
import { isPortalVerified, portalVerifyCookieName } from '@/lib/booking-portal'
import { loadTripDocument, type TripDocKind } from '@/lib/trip-page/documents'
import { loadSenderTenant } from '@/lib/sender-tenant'
import { identityFromTenant, fetchLogoDataUrl } from '@/lib/company-identity'
import { checkPublicHttpUrl } from '@/lib/ssrf-guard'
import { serverPdfFontFor } from '@/lib/pdf/jspdf-font-server'
import { ownWords } from '@/lib/pdf/jspdf-font'
import { generateInvoicePDF } from '@/lib/invoice-pdf-generator'
import { generateReceiptPDF } from '@/lib/receipt-pdf-generator'
import { documentLanguage } from '@/lib/customer-language/document-language-server'

/**
 * GET /api/q/<token>/documents/<kind>/<id>: an invoice or receipt PDF from the
 * trip page (lib/trip-page/documents). Only for a booked trip, only for a
 * visitor holding the door-check cookie, and only for a document of this
 * trip and booking; anything else is not found. The PDF is the one staff
 * download and send, on the company's letterhead; it is made on request and
 * never stored, and the response is not cached.
 */
const KINDS: TripDocKind[] = ['invoice', 'booking-receipt', 'invoice-receipt']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const notFound = () => NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })

export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string; kind: string; id: string }> }) {
  try {
    const { token, kind, id } = await params
    if (!isValidQuoteToken(token) || !KINDS.includes(kind as TripDocKind) || !UUID.test(id)) return notFound()

    const ip = getClientIdentifier(request)
    if (!checkRateLimit(`trip-doc:${ip}`, 'api').success) {
      return NextResponse.json({ success: false, error: 'Too many requests — please try again in a minute.' }, { status: 429 })
    }

    const admin = adminDb()
    const link = await loadQuoteLink(admin, token, new Date())
    // A link without the price (migration 501) has no booked-trip parts.
    if (!link || link.hide_price) return notFound()
    const booked = await loadBookedTrip(admin, link.tenant_id, link.quote_id)
    const portalToken = booked?.portalToken
    if (!booked || !portalToken || !isPortalVerified(portalToken, request.cookies.get(portalVerifyCookieName(portalToken))?.value)) {
      return NextResponse.json({ success: false, error: 'Please confirm it’s you first.' }, { status: 403 })
    }
    const { data: quote } = await admin
      .from('b2c_quotes').select('itinerary_id').eq('id', link.quote_id).eq('tenant_id', link.tenant_id).maybeSingle()

    const doc = await loadTripDocument(admin, {
      tenantId: link.tenant_id,
      itineraryId: (quote as { itinerary_id?: string | null } | null)?.itinerary_id ?? null,
      bookingId: booked.booking.id,
      bookingNumber: booked.booking.booking_number,
    }, kind as TripDocKind, id)
    if (!doc) return notFound()

    // The letterhead, as the WhatsApp invoice: the logo URL is checked before
    // the server fetches it (SSRF).
    const tenant = await loadSenderTenant(link.tenant_id)
    const identity = identityFromTenant(tenant)
    const logoUrl = tenant?.logo_url
    const logoDataUrl = logoUrl && (await checkPublicHttpUrl(logoUrl)).ok ? await fetchLogoDataUrl(logoUrl) : undefined
    const company = { ...identity, logoDataUrl }

    const language = await documentLanguage(admin, link.tenant_id, {
      itineraryId: (quote as { itinerary_id?: string | null } | null)?.itinerary_id,
    })
    let bytes: ArrayBuffer
    let name: string
    if (doc.kind === 'invoice') {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the invoice row, as the WhatsApp route hands it in
      bytes = generateInvoicePDF(doc.invoice as any, company, await serverPdfFontFor(doc.invoice, identity, ownWords(language)), language).output('arraybuffer')
      name = `invoice-${String(doc.invoice.invoice_number ?? id).replace(/[^A-Za-z0-9-]/g, '')}.pdf`
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the generator reads number, client, total and currency only
      bytes = generateReceiptPDF(doc.receipt, doc.invoiceLike as any, company, await serverPdfFontFor(doc.receipt, identity, ownWords(language)), language).output('arraybuffer')
      name = `receipt-${doc.receipt.receiptNumber.replace(/[^A-Za-z0-9-]/g, '')}.pdf`
    }
    return new NextResponse(bytes, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${name}"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (err) {
    console.error('[trip document GET]', err)
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}
