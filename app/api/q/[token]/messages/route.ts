import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { isValidQuoteToken } from '@/lib/quotes/quote-link'
import { loadQuoteLink } from '@/lib/quotes/quote-page-data'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'
import { readTripThread, postTripMessage } from '@/lib/trips/trip-thread'
import { versionThreads } from '@/lib/quotes/version-switch'

/**
 * The quote page's chat: the same trip thread as the itinerary share page
 * (lib/trips/trip-thread), so the office reads one conversation whichever
 * page the customer wrote from. Token-authenticated: the live quote_links
 * token in the path IS the credential (middleware self-auth list). The
 * thread belongs to the quote's itinerary; a quote without one has no chat.
 * They read the threads of the trip's other versions too, and write to this one's.
 */

async function resolve(token: string) {
  if (!isValidQuoteToken(token)) return null
  const admin = adminDb()
  const link = await loadQuoteLink(admin, token, new Date())
  // A link without the price (migration 501) has no chat: the trip's one
  // thread is the client's conversation, not for a partner's customers.
  if (!link || link.hide_price) return null
  const { data: quote } = await admin
    .from('b2c_quotes')
    .select('itinerary_id')
    .eq('id', link.quote_id)
    .eq('tenant_id', link.tenant_id)
    .maybeSingle()
  const itineraryId = (quote as { itinerary_id?: string | null } | null)?.itinerary_id
  if (!itineraryId) return null
  return { admin, tenantId: link.tenant_id, quoteId: link.quote_id, itineraryId }
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    const r = await resolve(token)
    if (!r) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
    const threads = await versionThreads(r.admin, r.tenantId, r.quoteId, r.itineraryId)
    return NextResponse.json({ success: true, messages: await readTripThread(r.admin, threads) })
  } catch (err) {
    console.error('[quote messages GET]', err)
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    const ip = getClientIdentifier(request)
    if (!checkRateLimit(`quote-msg:${ip}`, 'chat').success || !checkRateLimit(`quote-msg:${token}`, 'chat').success) {
      return NextResponse.json({ success: false, error: 'Too many messages — please slow down.' }, { status: 429 })
    }
    const r = await resolve(token)
    if (!r) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
    let body: unknown
    try { body = await request.json() } catch {
      return NextResponse.json({ success: false, error: 'Invalid request' }, { status: 400 })
    }
    const result = await postTripMessage(r.admin, { tenantId: r.tenantId, itineraryId: r.itineraryId, body })
    if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: result.status })
    return NextResponse.json({ success: true, message: result.message })
  } catch (err) {
    console.error('[quote messages POST]', err)
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}
