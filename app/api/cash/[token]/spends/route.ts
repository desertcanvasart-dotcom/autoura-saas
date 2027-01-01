import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { supplierLinkLimited } from '@/lib/supplier-rate-limits'
import { MAX_HOLDER_LINES, cashOfLink } from '@/lib/trip-cash-link'
import { addSpend, spendFromForm } from '@/lib/trip-cash-server'

// ============================================
// POST /api/cash/[token]/spends — the holder adds what they paid
// ============================================
// No login: the token is the credential (migration 546; middleware lets the
// path through and this route checks it). Multipart: float_id (one of the
// holder's own currencies), description, amount, spent_on, receipt?. The
// line waits for the office; it counts nowhere until accepted.

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const limited = await supplierLinkLimited(request)
  if (limited) return limited
  const { token } = await params
  const form = await request.formData().catch(() => null)
  if (!form) return bad(msg('Send the payment as a form.'))
  // The holder does not pick a priced service: the office does, when accepting.
  form.delete('service_id')
  const input = spendFromForm(form)
  if ('error' in input) return bad(input.error)
  const db = adminDb()
  try {
    const cash = await cashOfLink(db, token)
    if (!cash) return NextResponse.json({ success: false, error: msg('This link does not work any more. Ask the office for a new one.') }, { status: 404 })
    const f = cash.floats.find(x => x.id === String(form.get('float_id') ?? ''))
    if (!f) return bad(msg('Choose the currency you paid in.'))
    if (cash.spends.filter(s => s.float_id === f.id && s.entered_via === 'holder').length >= MAX_HOLDER_LINES) {
      return bad(msg('That is a lot of payments: send the rest to the office.'))
    }
    const r = await addSpend(db, cash.tenantId, f, cash.booking, input, { via: 'holder' })
    if (!r.ok) return NextResponse.json({ success: false, error: r.error }, { status: r.status })
    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('trip cash holder POST:', e)
    return NextResponse.json({ success: false, error: msg('It could not be saved. Try again.') }, { status: 500 })
  }
}

function bad(error: string) {
  return NextResponse.json({ success: false, error }, { status: 400 })
}
