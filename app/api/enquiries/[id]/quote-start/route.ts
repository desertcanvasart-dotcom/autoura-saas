// ============================================
// GET /api/enquiries/[id]/quote-start — a website request, for the Pricing Grid
// ============================================
// What "Quote this tour" opens the grid with: the client, the date, the
// travellers (children with their ages), and the days of the tour the request names
// (lib/publish/quote-from-enquiry.ts). Read-only, under row-level security:
// the request, its note and the tour are read as the signed-in member.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { loadEnquiryStart } from '@/lib/publish/load-enquiry-start'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(_request: NextRequest, { params }: Ctx) {
  try {
    const auth = await requireAuth()
    if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
    const { supabase, tenant_id } = auth
    if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })

    const { id } = await params
    if (!UUID.test(id)) return NextResponse.json({ success: false, error: msg('Request not found') }, { status: 404 })

    const start = await loadEnquiryStart(supabase as never, tenant_id, id)
    if (!start) return NextResponse.json({ success: false, error: msg('Request not found') }, { status: 404 })
    return NextResponse.json({ success: true, data: start })
  } catch (err) {
    console.error('[quote-start]', err)
    return NextResponse.json({ success: false, error: msg('Could not read the request') }, { status: 500 })
  }
}
