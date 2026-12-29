import { NextRequest, NextResponse } from 'next/server'
import { createElement } from 'react'
import { renderToBuffer } from '@react-pdf/renderer'
import { adminDb } from '@/lib/supabase-server'
import { loadDocumentIdentity } from '@/lib/document-identity'
import { isValidQuoteToken, quotePageState } from '@/lib/quotes/quote-link'
import { loadQuoteLink } from '@/lib/quotes/quote-page-data'
import { missingStay } from '@/lib/quotes/quote-prices'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'
import B2CQuotePDF from '@/components/pdf/B2CQuotePDF'
import { b2cPdfProps } from '@/lib/customer-language/quote-pdf'

/**
 * GET /api/q/[token]/pdf — "Download PDF" on the quote page: the same PDF the
 * Send button attaches, rendered now. Token-authenticated (middleware
 * self-auth list). Only while the page shows the price: an expired or
 * re-priced link gets no PDF either.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!isValidQuoteToken(token)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!checkRateLimit(`quote-pdf:${getClientIdentifier(request)}`, 'heavy').success) {
    return NextResponse.json({ error: 'Too many requests — please try again in a minute.' }, { status: 429 })
  }
  const admin = adminDb()
  const now = new Date()
  const link = await loadQuoteLink(admin, token, now)
  // A link without the price (migration 501): the PDF carries the price.
  if (!link || link.hide_price) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // The PDF's own columns (as lib/quotes/send-quote.ts reads the quote).
  const { data: quote } = await admin
    .from('b2c_quotes')
    .select('*, clients ( full_name, email, phone, nationality ), itineraries ( itinerary_code, trip_name, start_date, end_date, total_days, own_hotels )')
    .eq('id', link.quote_id)
    .eq('tenant_id', link.tenant_id)
    .maybeSingle()
  if (!quote) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const state = quotePageState(link, quote as Record<string, unknown>, now)
  const withheld = state === 'open' && (await missingStay(admin, link.tenant_id, quote)).missing
  if (withheld || state !== 'open' && state !== 'accepted' && state !== 'closed') {
    return NextResponse.json({ error: 'This quote is no longer available as a PDF. Please contact us.' }, { status: 410 })
  }

  const company = await loadDocumentIdentity(link.tenant_id)
  const bytes = (await renderToBuffer(createElement(B2CQuotePDF, { quote, company, ...(await b2cPdfProps(admin, link.tenant_id, quote as Record<string, unknown>)) } as never) as never)) as Buffer
  const name = String((quote as { quote_number?: unknown }).quote_number ?? 'quote').replace(/[^\w.-]+/g, '-')
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${name}.pdf"`,
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
    },
  })
}
