// The switch for Settings → WhatsApp → Connect WhatsApp, per company
// (migration 554, docs/plans/CONNECT-WHATSAPP.md D1). The Autoura team only.
// GET → { enabled }; PUT { enabled: boolean }. Switching it off hides the
// button; a company that has connected stays connected.

import { NextRequest, NextResponse } from 'next/server'
import { requireSuperAdmin } from '@/lib/super-admin'
import { connectAllowed } from '@/lib/whatsapp-signup'

type Params = { params: Promise<{ id: string }> }

export async function GET(_request: NextRequest, { params }: Params) {
  const auth = await requireSuperAdmin()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  try {
    return NextResponse.json({ success: true, enabled: await connectAllowed(auth.adminClient!, (await params).id) })
  } catch (error) {
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: Params) {
  const auth = await requireSuperAdmin()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { id } = await params
  const { enabled } = await request.json().catch(() => ({}))
  if (typeof enabled !== 'boolean') return NextResponse.json({ success: false, error: 'enabled must be true or false' }, { status: 400 })
  const table = auth.adminClient!.from('whatsapp_connect_access')
  const { error } = enabled
    ? await table.upsert({ tenant_id: id, enabled_by: auth.user!.id }, { onConflict: 'tenant_id' })
    : await table.delete().eq('tenant_id', id)
  if (error) {
    const missing = error.code === '42P01' || error.code === 'PGRST205'
    return NextResponse.json({ success: false, error: missing ? 'Run migration 554 (Connect WhatsApp) first.' : error.message }, { status: missing ? 503 : 500 })
  }
  return NextResponse.json({ success: true, enabled })
}
