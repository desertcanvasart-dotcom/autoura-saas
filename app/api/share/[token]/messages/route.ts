import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { isValidShareToken } from '@/lib/itinerary-share'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'
import { readTripThread, postTripMessage } from '@/lib/trips/trip-thread'

/**
 * The trip thread, traveller side. Token-authenticated like the report
 * route: the unrevoked share token IS the credential (middleware self-auth
 * allowlist; sweep proof = isValidShareToken + revoked_at). The thread itself
 * (read, write, conversation mirror, notify) is lib/trips/trip-thread, shared
 * with the quote page's chat.
 */

async function resolveShare(token: string) {
  if (!isValidShareToken(token)) return null
  const supabase = createAdminClient()
  const { data: share } = await supabase
    .from('itinerary_shares')
    .select('itinerary_id, tenant_id, revoked_at')
    .eq('token', token)
    .maybeSingle()
  if (!share || share.revoked_at) return null
  return { supabase, share }
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    const resolved = await resolveShare(token)
    if (!resolved) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
    }
    const { supabase, share } = resolved
    return NextResponse.json({ success: true, messages: await readTripThread(supabase, share.itinerary_id) })
  } catch (err) {
    console.error('[share messages GET]', err)
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    // Hardened client IP — never the client-controllable leftmost XFF entry.
    const ip = getClientIdentifier(request)
    if (!checkRateLimit(`share-msg:${ip}`, 'chat').success ||
        !checkRateLimit(`share-msg:${token}`, 'chat').success) {
      return NextResponse.json(
        { success: false, error: 'Too many messages — please slow down.' },
        { status: 429 }
      )
    }

    const resolved = await resolveShare(token)
    if (!resolved) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
    }
    const { supabase, share } = resolved

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid request' }, { status: 400 })
    }
    const result = await postTripMessage(supabase, { tenantId: share.tenant_id, itineraryId: share.itinerary_id, body })
    if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: result.status })
    return NextResponse.json({ success: true, message: result.message })
  } catch (err) {
    console.error('[share messages POST]', err)
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}
