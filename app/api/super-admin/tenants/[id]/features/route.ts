import { NextRequest, NextResponse } from 'next/server'
import { requireSuperAdmin } from '@/lib/super-admin'

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireSuperAdmin()
    if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
    const admin = auth.adminClient!
    const { id } = await params
    const body = await request.json()

    // Branding fields removed (mig 255): they live on tenants now, and a
    // write here would land in deprecated columns nothing reads — the exact
    // silent divergence that made every PDF render the wrong color.
    // The four always-on booleans (whatsapp/email/pdf/analytics) were dropped
    // in migration 343: nothing read them. Only real switches remain.
    const allowedFields = ['concierge_enabled', 'reads_requests', 'quiet_alerts', 'book_on_accept']
    const updates: Record<string, any> = {}
    for (const key of allowedFields) {
      if (body[key] !== undefined) updates[key] = body[key]
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ success: false, error: 'No valid fields to update' }, { status: 400 })
    }

    const { error } = await admin.from('tenant_features').update(updates).eq('tenant_id', id)
    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
