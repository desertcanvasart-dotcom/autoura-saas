import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { storedLookSchema, CUSTOMER_FONTS } from '@/lib/customer-page/look'
import { loadCustomerLook } from '@/lib/customer-page/load-look'

/**
 * Settings → Customer pages: the website look of the pages customers open
 * (the quote page /q/…, the itinerary share page /share/…). Migration 498,
 * tenants.customer_page, validated by lib/customer-page/look.ts.
 *   GET — what is stored, and the look the pages actually use (with every
 *         fallback applied), for the preview.
 *   PUT — admins: the whole stored look. An empty object clears it.
 */

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied

  const admin = createAdminClient()
  const { data } = await admin.from('tenants').select('customer_page').eq('id', auth.tenant_id!).maybeSingle()
  const look = await loadCustomerLook(admin as never, auth.tenant_id!)
  return NextResponse.json({
    success: true,
    data: {
      stored: ((data as { customer_page?: unknown } | null)?.customer_page ?? {}) as Record<string, unknown>,
      look,
      fonts: CUSTOMER_FONTS,
      canWrite: roleDenied(auth.role, 'admin') === null,
    },
  }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'admin')
  if (denied) return denied

  const body = await request.json().catch(() => null)
  const parsed = storedLookSchema.strict().safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const where = issue?.path?.length ? issue.path.join('.') : 'look'
    return NextResponse.json({ success: false, error: `${where}: ${issue?.message ?? 'not valid'}` }, { status: 400 })
  }
  // The trip address (pageHost) has its own save, which checks the address
  // first (./address/route.ts). Saving the look keeps it.
  const admin = createAdminClient()
  const { data: current } = await admin.from('tenants').select('customer_page').eq('id', auth.tenant_id!).maybeSingle()
  const pageHost = ((current as { customer_page?: Record<string, unknown> | null } | null)?.customer_page ?? {}).pageHost
  const merged = { ...parsed.data, ...(typeof pageHost === 'string' ? { pageHost } : {}) }
  const value = Object.keys(merged).length ? merged : null
  const { error } = await admin
    .from('tenants')
    .update({ customer_page: value as never })
    .eq('id', auth.tenant_id!)
  if (error) return NextResponse.json({ success: false, error: msg('Could not save the look') }, { status: 500 })
  return NextResponse.json({ success: true })
}
