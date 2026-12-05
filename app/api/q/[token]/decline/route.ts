import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { cleanClientText } from '@/lib/itinerary-share'
import { isValidQuoteToken } from '@/lib/quotes/quote-link'
import { loadQuoteLink } from '@/lib/quotes/quote-page-data'
import { declineQuote } from '@/lib/quotes/quote-page-actions'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'

/**
 * POST /api/q/[token]/decline — "Not for me" on the quote page, with an
 * optional reason. Token-authenticated (middleware self-auth list).
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!isValidQuoteToken(token)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const ip = getClientIdentifier(request)
  if (!checkRateLimit(`quote-answer:${ip}`, 'contact').success || !checkRateLimit(`quote-answer:${token}`, 'contact').success) {
    return NextResponse.json({ error: 'Too many requests — please try again in a minute.' }, { status: 429 })
  }
  const admin = adminDb()
  const link = await loadQuoteLink(admin, token, new Date())
  // A link without the price (migration 501) shows the trip only.
  if (!link || link.hide_price) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const result = await declineQuote(admin, link, cleanClientText(body.reason, 1000))
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ success: true })
}
