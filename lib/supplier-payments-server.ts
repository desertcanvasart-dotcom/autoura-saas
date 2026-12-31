// ============================================
// Supplier payments, server side
// ============================================
// Server only (service-role client): every read and write is scoped to the
// caller's company here, as the payment tables refuse browser writes
// (migration 541).
//
// The trip's cost stays one expense per supplier line (migration 396). While
// a line is part-paid its expense stays pending; once it is paid in full, or
// marked "nothing more to pay", the expense becomes PAID for what was
// actually paid. Undoing a payment puts it back and lets the line's own
// expense rules (lib/bookings/supplier-expense) take over again.

import { msg } from '@/lib/i18n/core'
import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { nextDocumentNumber, insertWithUniqueRetry } from '@/lib/document-numbering'
import { checkContractUpload } from '@/lib/supplier-contracts'
import { safeKeySegment } from '@/lib/storage-key'
import {
  expenseCategoryForSupplierType, syncSupplierExpense, vocabularyTypeForSupplierType,
} from '@/lib/bookings/supplier-expense'
import { lineDue, termFor, type PayBooking, type PayLine } from '@/lib/supplier-payments'

export const PROOFS_BUCKET = 'supplier-payment-proofs'
const MAX_PROOF_BYTES = 10 * 1024 * 1024
const PROOF_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

export const LINE_COLS = 'id, booking_id, supplier_id, supplier_name, supplier_type, service_description, service_date, status, resource_kind, quoted_cost, confirmed_cost, cost_currency, confirmed_at, requested_at, pay_due_on, pay_settled_at'
const BOOKING_COLS = 'id, booking_number, trip_name, currency, start_date, booking_date, created_at, status'

export interface PayData {
  lines: PayLine[]
  bookings: Map<string, PayBooking>
  paidByLine: Map<string, number>
  supplierTerms: Map<string, unknown>
  companyTerms: unknown
}

/** Everything the list needs, for the whole company or some lines. */
export async function loadPayData(db: SupabaseClient, tenantId: string, lineIds?: string[]): Promise<PayData> {
  const lines = lineIds
    ? await db.from('booking_supplier_status').select(LINE_COLS).eq('tenant_id', tenantId).in('id', lineIds)
    : await fetchAllPages<PayLine, { message: string }>((from, to) =>
      db.from('booking_supplier_status').select(LINE_COLS).eq('tenant_id', tenantId).order('id').range(from, to))
  if (lines.error) throw new Error(`could not read the supplier lines: ${lines.error.message}`)
  const rows = (lines.data ?? []) as PayLine[]
  const bookingIds = [...new Set(rows.map(l => l.booking_id))]
  const supplierIds = [...new Set(rows.map(l => l.supplier_id).filter((v): v is string => !!v))]
  const ids = rows.map(l => l.id)
  const chunks = <T,>(list: T[]) => Array.from({ length: Math.ceil(list.length / 300) }, (_, i) => list.slice(i * 300, i * 300 + 300))

  const [bookings, suppliers, splits, expenses, tenant] = await Promise.all([
    Promise.all(chunks(bookingIds).map(c => db.from('bookings').select(BOOKING_COLS).eq('tenant_id', tenantId).in('id', c))),
    Promise.all(chunks(supplierIds).map(c => db.from('suppliers').select('id, pay_terms').eq('tenant_id', tenantId).in('id', c))),
    Promise.all(chunks(ids).map(c => db.from('supplier_payment_lines').select('line_id, amount').eq('tenant_id', tenantId).in('line_id', c))),
    Promise.all(chunks(ids).map(c => db.from('expenses').select('booking_supplier_status_id, amount, status').eq('tenant_id', tenantId).in('booking_supplier_status_id', c))),
    db.from('tenants').select('supplier_pay_terms').eq('id', tenantId).maybeSingle(),
  ])
  for (const r of [...bookings, ...suppliers, ...splits, ...expenses, tenant]) if (r.error) throw new Error(`could not read the payments: ${r.error.message}`)

  const paidByLine = new Map<string, number>()
  for (const r of splits) for (const s of (r.data ?? []) as Array<{ line_id: string; amount: number | string }>) {
    paidByLine.set(s.line_id, (paidByLine.get(s.line_id) ?? 0) + Number(s.amount))
  }
  // An expense marked paid on the Payables tab, with no payment recorded here.
  for (const r of expenses) for (const e of (r.data ?? []) as Array<{ booking_supplier_status_id: string; amount: number | string; status: string }>) {
    if (e.status === 'paid' && !paidByLine.has(e.booking_supplier_status_id)) paidByLine.set(e.booking_supplier_status_id, Number(e.amount))
  }
  const settledByExpense = new Set<string>()
  for (const r of expenses) for (const e of (r.data ?? []) as Array<{ booking_supplier_status_id: string; status: string }>) {
    if (e.status === 'paid') settledByExpense.add(e.booking_supplier_status_id)
  }
  return {
    lines: rows.map(l => (settledByExpense.has(l.id) && !l.pay_settled_at ? { ...l, pay_settled_at: 'expense' } : l)),
    bookings: new Map(bookings.flatMap(r => (r.data ?? []) as PayBooking[]).map(b => [b.id, b])),
    paidByLine,
    supplierTerms: new Map(suppliers.flatMap(r => (r.data ?? []) as Array<{ id: string; pay_terms: unknown }>).map(s => [s.id, s.pay_terms])),
    companyTerms: (tenant.data as { supplier_pay_terms?: unknown } | null)?.supplier_pay_terms ?? null,
  }
}

/** What is left on each line, and its next due day. */
export function leftOn(data: PayData, lineId: string): { left: number; next: string | null; total: number | null; currency: string } | null {
  const l = data.lines.find(x => x.id === lineId)
  const b = l && data.bookings.get(l.booking_id)
  if (!l || !b) return null
  const due = lineDue(l, b, termFor(l.supplier_type, l.supplier_id ? data.supplierTerms.get(l.supplier_id) : null, data.companyTerms))
  const paid = data.paidByLine.get(l.id) ?? 0
  return { left: due.total === null ? 0 : Math.max(0, Math.round((due.total - paid) * 100) / 100), next: due.dues.find(d => d.on)?.on ?? null, total: due.total, currency: due.currency }
}

export async function storeProof(db: SupabaseClient, tenantId: string, file: File):
  Promise<{ ok: true; path: string; type: string } | { ok: false; error: string; status: number }> {
  if (file.size > MAX_PROOF_BYTES) return { ok: false, error: msg('The file is too large (10 MB maximum).'), status: 413 }
  if (!PROOF_TYPES.includes(file.type)) return { ok: false, error: msg('Use a photo (JPEG, PNG, WEBP) or a PDF.'), status: 415 }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const verdict = checkContractUpload(bytes, file.type)
  if (!verdict.ok) return { ok: false, error: msg('The file does not look like a photo or a PDF.'), status: 400 }
  const path = `${safeKeySegment(tenantId, 'tenant')}/${crypto.randomUUID()}.${verdict.ext}`
  let up = await db.storage.from(PROOFS_BUCKET).upload(path, bytes, { contentType: verdict.type, upsert: false })
  if (up.error && /not found/i.test(up.error.message)) {
    await db.storage.createBucket(PROOFS_BUCKET, { public: false, fileSizeLimit: MAX_PROOF_BYTES, allowedMimeTypes: PROOF_TYPES })
    up = await db.storage.from(PROOFS_BUCKET).upload(path, bytes, { contentType: verdict.type, upsert: false })
  }
  if (up.error) {
    console.error('supplier payment proof upload:', up.error.message)
    return { ok: false, error: msg('The proof could not be saved.'), status: 500 }
  }
  return { ok: true, path, type: verdict.type }
}

interface PaymentRow { id: string; paid_on: string; method: string; reference: string | null }

/**
 * After payments change on a line: settle it (expense paid for what was
 * paid) when paid in full or marked so; otherwise give it back to its own
 * expense rules.
 */
export async function settleLine(db: SupabaseClient, tenantId: string, lineId: string, opts: { markSettled?: boolean } = {}): Promise<void> {
  const [lineRes, splitsRes] = await Promise.all([
    db.from('booking_supplier_status').select(`${LINE_COLS}, confirmation_number`).eq('id', lineId).eq('tenant_id', tenantId).maybeSingle(),
    db.from('supplier_payment_lines').select('amount, supplier_payments ( id, paid_on, method, reference )').eq('line_id', lineId).eq('tenant_id', tenantId),
  ])
  if (lineRes.error || !lineRes.data) throw new Error(`could not read the line: ${lineRes.error?.message ?? 'not found'}`)
  if (splitsRes.error) throw new Error(`could not read its payments: ${splitsRes.error.message}`)
  const line = lineRes.data as PayLine & { confirmation_number: string | null }
  const splits = (splitsRes.data ?? []) as unknown as Array<{ amount: number | string; supplier_payments: PaymentRow | null }>
  const paid = Math.round(splits.reduce((t, s) => t + Number(s.amount), 0) * 100) / 100
  const last = splits.map(s => s.supplier_payments).filter((p): p is PaymentRow => !!p).sort((a, b) => b.paid_on.localeCompare(a.paid_on))[0]

  const { data: booking, error: bErr } = await db.from('bookings').select('id, booking_number, itinerary_id, currency, start_date, booking_date, created_at, trip_name, status').eq('id', line.booking_id).maybeSingle()
  if (bErr || !booking) throw new Error('could not read the booking')
  const data: PayData = { lines: [line], bookings: new Map([[booking.id, booking as PayBooking]]), paidByLine: new Map([[line.id, paid]]), supplierTerms: new Map(), companyTerms: null }
  const total = leftOn(data, line.id)?.total ?? null
  const settled = paid > 0 && (opts.markSettled || !!line.pay_settled_at || (total !== null && paid >= total - 0.005))

  const { data: expense, error: eErr } = await db.from('expenses').select('id, status').eq('booking_supplier_status_id', lineId).eq('tenant_id', tenantId).maybeSingle()
  if (eErr) throw new Error(`could not read the line's expense: ${eErr.message}`)

  if (settled && last) {
    const now = new Date().toISOString()
    const up = await db.from('booking_supplier_status').update({ pay_settled_at: line.pay_settled_at ?? now }).eq('id', lineId).eq('tenant_id', tenantId)
    if (up.error) throw new Error(up.error.message)
    const paidFields = {
      amount: paid, currency: (line.cost_currency || booking.currency || 'EUR').toUpperCase(), status: 'paid',
      payment_date: last.paid_on, payment_method: last.method, payment_reference: last.reference || line.confirmation_number || null, updated_at: now,
    }
    if (expense) {
      const e = await db.from('expenses').update(paidFields).eq('id', expense.id).eq('tenant_id', tenantId)
      if (e.error) throw new Error(e.error.message)
    } else {
      const { error } = await insertWithUniqueRetry({
        generateRow: async () => ({
          tenant_id: tenantId,
          expense_number: await nextDocumentNumber({ supabase: db, prefix: 'EXP', table: 'expenses', column: 'expense_number', tenantId }),
          itinerary_id: booking.itinerary_id ?? null,
          booking_supplier_status_id: line.id,
          supplier_id: line.supplier_id,
          supplier_name: line.supplier_name,
          supplier_type: vocabularyTypeForSupplierType(line.supplier_type),
          category: expenseCategoryForSupplierType(line.supplier_type),
          description: [line.supplier_name, line.service_description].filter(Boolean).join(' — '),
          expense_date: (line.service_date || booking.start_date || last.paid_on).slice(0, 10),
          notes: `Paid to ${line.supplier_name} for booking ${booking.booking_number}.`,
          ...paidFields,
        }),
        insert: async row => await db.from('expenses').insert([row]).select('id').single(),
      })
      if (error) throw new Error(`could not record the cost: ${(error as { message?: string }).message ?? ''}`)
    }
    return
  }

  // Not settled (any more): the line's own rules decide its expense again.
  if (line.pay_settled_at) {
    const up = await db.from('booking_supplier_status').update({ pay_settled_at: null }).eq('id', lineId).eq('tenant_id', tenantId)
    if (up.error) throw new Error(up.error.message)
  }
  if (expense && expense.status === 'paid') {
    const e = await db.from('expenses').update({ status: 'pending', payment_date: null, payment_method: null, updated_at: new Date().toISOString() }).eq('id', expense.id).eq('tenant_id', tenantId)
    if (e.error) throw new Error(e.error.message)
  }
  const sync = await syncSupplierExpense(db, tenantId, lineId)
  if (!sync.ok) throw new Error(sync.error)
}
