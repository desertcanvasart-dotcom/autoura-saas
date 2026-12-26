// GET /api/super-admin/whatsapp-held — WhatsApp messages to the shared number
// that no single company could be named for (migration 549,
// lib/whatsapp-shared-routing). They belong to no company, so only the
// Autoura team sees them, and gives each one to a company
// (POST …/whatsapp-held/[id]/assign).
//
// ?show=assigned lists the last 100 already assigned, with who did it.

import { NextRequest, NextResponse } from 'next/server'
import { requireSuperAdmin } from '@/lib/super-admin'

const COLUMNS = 'id, from_number, sender_name, message_body, media_type, media_filename, reason, candidate_tenant_ids, received_at, assigned_tenant_id, assigned_by_email, assigned_at'

export async function GET(request: NextRequest) {
  try {
    const auth = await requireSuperAdmin()
    if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
    // The table is not in the generated types yet.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const admin = auth.adminClient! as any
    const assigned = request.nextUrl.searchParams.get('show') === 'assigned'

    let query = admin.from('whatsapp_held_messages').select(COLUMNS)
    query = assigned
      ? query.not('assigned_at', 'is', null).order('assigned_at', { ascending: false }).limit(100)
      : query.is('assigned_at', null).order('received_at', { ascending: false }).limit(500)
    const [{ data: messages, error }, { data: tenants, error: tenantsError }, { count, error: countError }] = await Promise.all([
      query,
      admin.from('tenants').select('id, company_name').order('company_name', { ascending: true }),
      admin.from('whatsapp_held_messages').select('id', { count: 'exact', head: true }).is('assigned_at', null),
    ])
    if (error) {
      if (error.code === '42P01' || /whatsapp_held_messages/.test(error.message)) {
        return NextResponse.json({ success: false, error: 'Run migration 549 (held WhatsApp messages) first.' }, { status: 503 })
      }
      throw error
    }
    if (tenantsError) throw tenantsError
    if (countError) throw countError

    return NextResponse.json({ success: true, messages: messages ?? [], tenants: tenants ?? [], waiting: count ?? 0 })
  } catch (error: unknown) {
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 })
  }
}
