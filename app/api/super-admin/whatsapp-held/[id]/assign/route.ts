// POST /api/super-admin/whatsapp-held/[id]/assign — give a held WhatsApp
// message to a company (migration 549). Body: { tenant_id }.
// The Autoura team only. Who assigned it, to whom and when are kept on the
// held row (assigned_by, assigned_by_email, assigned_tenant_id, assigned_at).

import { NextRequest, NextResponse } from 'next/server'
import { requireSuperAdmin } from '@/lib/super-admin'
import { assignHeldMessage } from '@/lib/whatsapp-shared-routing'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireSuperAdmin()
    if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
    const { id } = await params
    const body = await request.json().catch(() => ({}))
    const tenantId = typeof body?.tenant_id === 'string' ? body.tenant_id : ''
    if (!UUID.test(id) || !UUID.test(tenantId)) {
      return NextResponse.json({ success: false, error: 'Choose a company for this message.' }, { status: 400 })
    }

    const result = await assignHeldMessage(auth.adminClient!, {
      heldId: id,
      tenantId,
      actor: { id: auth.user!.id, email: auth.user!.email ?? null },
    })
    if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: result.status })
    return NextResponse.json({ success: true, conversation_id: result.conversationId, tenant_id: result.tenantId })
  } catch (error: unknown) {
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 })
  }
}
