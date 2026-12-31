import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { tenantToday } from '@/lib/tenant-today'
import { loadPayData } from '@/lib/supplier-payments-server'
import { toPay } from '@/lib/supplier-payments'
import { buildStatement, cleanMonth, statementText, type StatementPayment } from '@/lib/supplier-statement'

// GET /api/supplier-payments/statement?key=<supplier key>&month=YYYY-MM
// A supplier's month (lib/supplier-statement): every service, paid and left,
// and the payments made that month, with the text for WhatsApp. The key is
// the To pay list's: the supplier's id, or name:<name> for a supplier typed
// on the line only. Managers and admins.

export async function GET(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const key = request.nextUrl.searchParams.get('key') ?? ''
  const month = cleanMonth(request.nextUrl.searchParams.get('month'))
  if (!key || key.startsWith('none:') || key.length > 300) return NextResponse.json({ success: false, error: msg('Choose a supplier.') }, { status: 400 })
  if (!month) return NextResponse.json({ success: false, error: msg('Choose a month.') }, { status: 400 })
  const db = adminDb()
  try {
    const today = auth.supabase ? await tenantToday(auth.supabase, auth.tenant_id) : new Date().toISOString().slice(0, 10)
    const group = toPay({ ...(await loadPayData(db, auth.tenant_id)), today, withPaid: true }).suppliers.find(g => g.key === key)
    const byName = key.startsWith('name:') ? key.slice(5) : null
    const name = group?.name ?? null
    let supplierName = name
    if (!supplierName && !byName) {
      const { data } = await db.from('suppliers').select('name').eq('id', key).eq('tenant_id', auth.tenant_id).maybeSingle()
      supplierName = (data as { name?: string } | null)?.name ?? null
    }
    if (!supplierName && !byName) return NextResponse.json({ success: false, error: msg('Supplier not found') }, { status: 404 })
    const from = `${month}-01`
    const to = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1)).toISOString().slice(0, 10)
    let q = db.from('supplier_payments').select('paid_on, amount, currency, method, reference')
      .eq('tenant_id', auth.tenant_id).gte('paid_on', from).lt('paid_on', to)
    q = byName ? q.is('supplier_id', null).ilike('supplier_name', byName.replace(/[%_\\]/g, m => `\\${m}`)) : q.eq('supplier_id', key)
    const [payments, tenant] = await Promise.all([q, db.from('tenants').select('company_name').eq('id', auth.tenant_id).maybeSingle()])
    if (payments.error) throw new Error(payments.error.message)
    const statement = buildStatement(supplierName ?? byName ?? 'Supplier', month, group?.lines ?? [], (payments.data ?? []) as StatementPayment[])
    return NextResponse.json({ success: true, data: { statement, text: statementText(statement, (tenant.data as { company_name?: string } | null)?.company_name ?? null) } })
  } catch (e) {
    console.error('supplier statement:', e)
    return NextResponse.json({ success: false, error: msg('The statement could not be made.') }, { status: 500 })
  }
}
