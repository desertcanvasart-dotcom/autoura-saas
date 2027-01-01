import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { resolvePortalLink } from '@/lib/supplier-link-lookup'
import { applySupplierAnswer } from '@/lib/bookings/supplier-answer'
import { supplierLinkLimited } from '@/lib/supplier-rate-limits'

/**
 * A tap on the supplier's own page (lib/supplier-portal, migration 449).
 * Token-authenticated and on the middleware self-auth allowlist: the token
 * resolves to one unrevoked link = one supplier at one agency, and the line
 * must be that supplier's, at that agency, not covered by the agency itself.
 * The body can only say the answer; applied by lib/bookings/supplier-answer.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string; lineId: string }> }) {
  try {
    const limited = await supplierLinkLimited(request)
    if (limited) return limited
    const { token, lineId } = await params
    const db = adminDb()
    const link = await resolvePortalLink(db, token)
    if (!link) return NextResponse.json({ success: false, error: msg('This link no longer works — please contact the agency') }, { status: 404 })

    const { data: line } = await db
      .from('booking_supplier_status')
      .select('id, booking_id, status, supplier_type, supplier_name, service_description, resource_kind')
      .eq('id', lineId)
      .eq('tenant_id', link.tenant_id)
      .eq('supplier_id', link.supplier_id)
      .maybeSingle()
    if (!line || line.resource_kind === 'own') return NextResponse.json({ success: false, error: msg('Not found') }, { status: 404 })

    const result = await applySupplierAnswer(
      db, { tenantId: link.tenant_id, bookingId: line.booking_id, line, via: 'link' }, await request.json().catch(() => ({})),
    )
    if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: result.status })
    return NextResponse.json({ success: true, status: result.status })
  } catch (error) {
    console.error('[supplier page] error:', error)
    return NextResponse.json({ success: false, error: msg('Could not save — please try again') }, { status: 500 })
  }
}
