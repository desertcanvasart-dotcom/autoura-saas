import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { cleanClientText } from '@/lib/itinerary-share'
import { isValidQuoteToken } from '@/lib/quotes/quote-link'
import { loadQuoteLink } from '@/lib/quotes/quote-page-data'
import { acceptQuote } from '@/lib/quotes/quote-page-actions'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'

/**
 * POST /api/q/[token]/accept — "Accept this quote" on the quote page.
 * Token-authenticated (middleware self-auth list). Marks the quote accepted
 * and alerts the team; makes the booking where the company has that switched
 * on (migration 563). Takes no payment.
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
  const name = cleanClientText(body.name, 120)
  if (!name) return NextResponse.json({ error: 'Please type your name.' }, { status: 400 })
  if (body.agree !== true) return NextResponse.json({ error: 'Please tick the box to confirm.' }, { status: 400 })

  const result = await acceptQuote(admin, link, name)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ success: true })
}
