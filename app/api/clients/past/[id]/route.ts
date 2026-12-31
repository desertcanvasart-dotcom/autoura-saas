import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { msg } from '@/lib/i18n/core'

// ============================================
// POST /api/clients/past/[id] — somebody wrote to this past client
// ============================================
// Body { written: true } notes it now (they are not due again for 12 months);
// { written: false } takes it back (a mistake). { do_not_contact: true }
// takes them off the list for good.

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { tenant_id } = auth
  if (!tenant_id) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const now = new Date().toISOString()
  const set: Record<string, unknown> = { updated_at: now }
  if (body.written === true) set.past_client_written_at = now
  else if (body.written === false) set.past_client_written_at = null
  if (body.do_not_contact === true) { set.do_not_contact = true; set.do_not_contact_at = now }
  if (Object.keys(set).length === 1) return NextResponse.json({ success: false, error: msg('Nothing to change') }, { status: 400 })
  const { data, error } = await adminDb().from('clients').update(set).eq('id', id).eq('tenant_id', tenant_id).select('id').maybeSingle()
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  if (!data) return NextResponse.json({ success: false, error: msg('Client not found') }, { status: 404 })
  return NextResponse.json({ success: true })
}
