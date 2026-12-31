// GET /api/maps/search?q=…&city=… — find a place to pin (docs/integrations/LOCATIONS.md,
// stage B, decision 4). Staff only. Proxies OpenStreetMap's Nominatim, whose
// results may be kept with credit (ODbL). Its usage policy is kept here:
//  - an app name that identifies the caller (no user or company details);
//  - at most one request a second, across everyone on this server;
//  - a search button, never search-as-you-type;
//  - the address can be pointed at another Nominatim service (MAP_SEARCH_URL).
// What comes back is a list to choose from; a person confirms the pin.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { shapeResults } from '@/lib/maps/search'

export const dynamic = 'force-dynamic'

const SEARCH_URL = process.env.MAP_SEARCH_URL || 'https://nominatim.openstreetmap.org/search'
const USER_AGENT = 'Autoura/1.0 (+https://getautoura.net)'

let nextSlot = 0
/** Wait for this server's next free one-second slot; refuse if the queue is long. */
async function takeSlot(): Promise<boolean> {
  const now = Date.now()
  const slot = Math.max(now, nextSlot)
  if (slot - now > 5_000) return false
  nextSlot = slot + 1_000
  if (slot > now) await new Promise(r => setTimeout(r, slot - now))
  return true
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })

  const q = (request.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 200)
  const city = (request.nextUrl.searchParams.get('city') ?? '').trim().slice(0, 80)
  if (q.length < 3) return NextResponse.json({ success: false, error: msg('Type at least 3 letters to search.') }, { status: 400 })

  if (!(await takeSlot())) {
    return NextResponse.json({ success: false, error: msg('Searches are busy right now. Try again in a few seconds.') }, { status: 429 })
  }

  const url = new URL(SEARCH_URL)
  url.searchParams.set('q', city && !q.toLowerCase().includes(city.toLowerCase()) ? `${q}, ${city}` : q)
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('limit', '6')
  url.searchParams.set('addressdetails', '0')
  try {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en' }, cache: 'no-store', signal: AbortSignal.timeout(8_000) })
    if (!res.ok) return NextResponse.json({ success: false, error: `The map search answered ${res.status}. Try again, or paste a map link instead.` }, { status: 502 })
    return NextResponse.json({
      success: true,
      data: shapeResults(await res.json()),
      attribution: 'Search results © OpenStreetMap contributors',
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ success: false, error: msg('The map search did not answer. Try again, or paste a map link instead.') }, { status: 502 })
  }
}
