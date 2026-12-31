import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { gateRole } from '@/lib/api-role-gate'
import { cleanPayLink } from '@/lib/quotes/deposit-pay'

/**
 * The customer's own deposit payment link on a client quote (migration 548).
 *   GET   — { link, companyLink }: this quote's link, and the company's
 *           general one used when it has none.
 *   PATCH { link } — save it (an http(s) address) or clear it (blank).
 * Shown on the quote page with "Pay the deposit" once the customer accepts
 * (lib/quotes/deposit-pay). Autoura takes no money: it shows the link.
 */
type Params = { params: Promise<{ type: string; id: string }> }

export async function GET(_request: NextRequest, { params }: Params) {
  const { type, id } = await params
  if (type !== 'b2c') return NextResponse.json({ success: true, link: null, companyLink: null })
  const { supabase, tenant_id } = await requireAuth()
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })
  const [quote, tenant] = await Promise.all([
    supabase.from('b2c_quotes').select('deposit_pay_link').eq('id', id).eq('tenant_id', tenant_id).maybeSingle(),
    supabase.from('tenants').select('deposit_pay_link').eq('id', tenant_id).maybeSingle(),
  ])
  if (quote.error || !quote.data) return NextResponse.json({ success: false, error: msg('Quote not found') }, { status: 404 })
  return NextResponse.json({
    success: true,
    link: cleanPayLink((quote.data as { deposit_pay_link?: unknown }).deposit_pay_link),
    companyLink: cleanPayLink((tenant.data as { deposit_pay_link?: unknown } | null)?.deposit_pay_link),
  })
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const { type, id } = await params
  if (type !== 'b2c') return NextResponse.json({ success: false, error: msg('Client quotes only') }, { status: 400 })
  const gate = await gateRole('staff')
  if (gate) return gate
  const { user, tenant_id } = await requireAuth()
  if (!user || !tenant_id) return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })

  const body = (await request.json().catch(() => null)) as { link?: unknown } | null
  const raw = typeof body?.link === 'string' ? body.link.trim() : ''
  const link = raw ? cleanPayLink(raw) : null
  if (raw && !link) return NextResponse.json({ success: false, error: msg('The payment link must start with https://') }, { status: 400 })

  const { data, error } = await createAdminClient()
    .from('b2c_quotes')
    .update({ deposit_pay_link: link })
    .eq('id', id)
    .eq('tenant_id', tenant_id)
    .select('id')
  if (error) return NextResponse.json({ success: false, error: msg('The link could not be saved') }, { status: 500 })
  if (!data?.length) return NextResponse.json({ success: false, error: msg('Quote not found') }, { status: 404 })
  return NextResponse.json({ success: true, link })
}
