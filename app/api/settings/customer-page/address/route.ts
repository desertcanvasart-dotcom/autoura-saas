import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { tripHost, bareHost } from '@/lib/customer-page/hosts'
import { checkTripAddress } from '@/lib/customer-page/address-check'

/**
 * Settings → Customer pages → Trip address: tenants.customer_page.pageHost,
 * the address put on links sent to this company's customers
 * (lib/customer-page/hosts.ts). Admins only.
 *   PUT { pageHost: "trips.example.com" } — saved only once the address is
 *       in the trips.<site> form, belongs to no other company, and reaches
 *       this app (lib/customer-page/address-check.ts).
 *   PUT { pageHost: null } — removed: links go back to the app's address.
 * Links already sent keep working either way: the app's own address always
 * opens the pages.
 */
export async function PUT(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'admin')
  if (denied) return denied

  const body = await request.json().catch(() => null) as { pageHost?: unknown } | null
  const raw = body?.pageHost
  if (raw !== null && raw !== '' && typeof raw !== 'string') {
    return NextResponse.json({ success: false, error: 'pageHost must be an address or null' }, { status: 400 })
  }
  const typed = typeof raw === 'string' ? bareHost(raw.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '')) : ''

  let host: string | null = null
  if (typed) {
    host = tripHost(typed)
    if (!host) {
      return NextResponse.json(
        { success: false, error: msg('Use an address that starts with "trips." and then your website, for example trips.yourwebsite.com.') },
        { status: 400 },
      )
    }
  }

  const admin = createAdminClient()
  if (host) {
    // One company per address: on a trip address only its owner's pages open.
    const { data: taken } = await admin
      .from('tenants')
      .select('id')
      .eq('customer_page->>pageHost', host)
      .neq('id', auth.tenant_id!)
      .limit(1)
    if (taken?.length) {
      return NextResponse.json({ success: false, error: `${host} is already used by another company.`, text: msg('{address} is already used by another company.'), address: host }, { status: 409 })
    }
    const check = await checkTripAddress(host)
    if (!check.ok) return NextResponse.json({ success: false, error: check.reason, text: check.text, address: host }, { status: 422 })
  }

  const { data: current, error: readErr } = await admin.from('tenants').select('customer_page').eq('id', auth.tenant_id!).maybeSingle()
  if (readErr) return NextResponse.json({ success: false, error: msg('Could not read your settings') }, { status: 500 })
  const stored = { ...(((current as { customer_page?: Record<string, unknown> | null } | null)?.customer_page) ?? {}) }
  if (host) stored.pageHost = host
  else delete stored.pageHost
  const value = Object.keys(stored).length ? stored : null

  const { error } = await admin.from('tenants').update({ customer_page: value as never }).eq('id', auth.tenant_id!)
  if (error) return NextResponse.json({ success: false, error: msg('Could not save the address') }, { status: 500 })
  return NextResponse.json({ success: true, pageHost: host })
}
