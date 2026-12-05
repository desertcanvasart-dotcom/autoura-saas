import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { isValidQuoteToken } from '@/lib/quotes/quote-link'
import { loadQuoteLink } from '@/lib/quotes/quote-page-data'
import { recordQuoteView } from '@/lib/quotes/quote-page-actions'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'

/**
 * POST /api/q/[token]/view — the quote page loaded in a browser (ViewPing).
 * Token-authenticated: the live quote_links token in the path IS the
 * credential (middleware self-auth list). Best-effort; always 204 for a live
 * link, 404 for anything else.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!isValidQuoteToken(token)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!checkRateLimit(`quote-view:${getClientIdentifier(request)}`, 'api').success) {
    return new NextResponse(null, { status: 204 })
  }
  const admin = adminDb()
  const link = await loadQuoteLink(admin, token, new Date())
  if (!link) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  try {
    await recordQuoteView(admin, link)
  } catch (e) {
    console.error('quote view count failed:', (e as Error).message)
  }
  return new NextResponse(null, { status: 204 })
}
