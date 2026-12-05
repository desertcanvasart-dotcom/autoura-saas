import { describe, it, expect } from 'vitest'
import { listTripDocuments, loadTripDocument, SHOWN_INVOICE_STATUSES } from '@/lib/trip-page/documents'

// The trip page's documents: only this company's, this trip's and this
// booking's; never a draft or cancelled invoice; a receipt only for money
// that arrived, never for a refund or penalty.

type Rows = Record<string, Array<Record<string, unknown>>>
function fakeDb(rows: Rows) {
  return {
    from(table: string) {
      const eqs: Array<[string, unknown]> = []
      const ins: Array<[string, unknown[]]> = []
      const match = () => (rows[table] ?? []).filter(r => eqs.every(([c, v]) => r[c] === v) && ins.every(([c, vs]) => vs.includes(r[c])))
      const q: Record<string, unknown> = {
        select: () => q,
        eq: (c: string, v: unknown) => { eqs.push([c, v]); return q },
        in: (c: string, vs: unknown[]) => { ins.push([c, vs]); return q },
        order: () => q,
        maybeSingle: async () => ({ data: match()[0] ?? null }),
        then: (res: (v: unknown) => unknown) => Promise.resolve({ data: match() }).then(res),
      }
      return q
    },
  } as never
}

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const scope = { tenantId: 't1', itineraryId: 'it1', bookingId: 'b1', bookingNumber: 'BK-2027-0001' }
const inv = (n: number, over: Record<string, unknown> = {}) => ({
  id: ID(n), tenant_id: 't1', itinerary_id: 'it1', invoice_number: `INV-${n}`, invoice_type: 'standard', issue_date: '2027-01-10',
  total_amount: 1000, currency: 'EUR', status: 'sent', client_name: 'Daniel Weber', ...over,
})
const bp = (n: number, over: Record<string, unknown> = {}) => ({
  id: ID(100 + n), tenant_id: 't1', booking_id: 'b1', amount: 300, currency: 'EUR', payment_type: 'deposit', payment_method: 'bank_transfer',
  status: 'received', payment_date: '2027-01-12', transaction_reference: null, receipt_number: `R-${n}`, ...over,
})

describe('which documents the traveller sees', () => {
  const db = fakeDb({
    invoices: [inv(1), inv(2, { status: 'draft' }), inv(3, { status: 'cancelled' }), inv(4, { tenant_id: 't2' }), inv(5, { itinerary_id: 'other' }), inv(6, { status: 'paid', invoice_type: 'deposit' })],
    booking_payments: [bp(1), bp(2, { status: 'pending' }), bp(3, { payment_type: 'refund' }), bp(4, { booking_id: 'b2' }), bp(5, { status: 'cleared', payment_type: 'balance' })],
    invoice_payments: [{ id: ID(200), tenant_id: 't1', invoice_id: ID(1), amount: 100, currency: 'EUR', payment_date: '2027-01-15' }, { id: ID(201), tenant_id: 't1', invoice_id: ID(2), amount: 50, currency: 'EUR' }],
  })
  it('sent invoices of this trip and company only; never a draft or cancelled one', async () => {
    const docs = await listTripDocuments(db, scope)
    expect(docs.filter(d => d.kind === 'invoice').map(d => d.id)).toEqual([ID(1), ID(6)])
    expect(docs.find(d => d.id === ID(6))?.title).toBe('Deposit invoice INV-6')
    expect(SHOWN_INVOICE_STATUSES).not.toContain('draft')
  })
  it('receipts for money that arrived on this booking; no refund, pending or other booking', async () => {
    const docs = await listTripDocuments(db, scope)
    expect(docs.filter(d => d.kind === 'booking-receipt').map(d => d.title)).toEqual(['Receipt R-1', 'Receipt R-5'])
  })
  it('invoice payments only for the invoices shown (not a draft\'s)', async () => {
    const docs = await listTripDocuments(db, scope)
    expect(docs.filter(d => d.kind === 'invoice-receipt').map(d => d.id)).toEqual([ID(200)])
  })
  it('a document from elsewhere is simply not found', async () => {
    expect(await loadTripDocument(db, scope, 'invoice', ID(2))).toBeNull()
    expect(await loadTripDocument(db, scope, 'invoice', ID(4))).toBeNull()
    expect(await loadTripDocument(db, scope, 'booking-receipt', ID(103))).toBeNull()
    expect(await loadTripDocument(db, scope, 'booking-receipt', ID(104))).toBeNull()
    expect(await loadTripDocument(db, scope, 'invoice-receipt', ID(201))).toBeNull()
  })
  it('a booking receipt names the booking; an invoice receipt its invoice', async () => {
    const b = await loadTripDocument(db, scope, 'booking-receipt', ID(101))
    expect(b).toMatchObject({ kind: 'receipt', receipt: { receiptNumber: 'R-1', referenceLabel: 'Booking', invoiceNumber: 'BK-2027-0001', amount: 300 } })
    const i = await loadTripDocument(db, scope, 'invoice-receipt', ID(200))
    expect(i).toMatchObject({ kind: 'receipt', receipt: { referenceLabel: 'Invoice', invoiceNumber: 'INV-1', clientName: 'Daniel Weber' } })
  })
  it('a trip with no itinerary has no invoices', async () => {
    const docs = await listTripDocuments(db, { ...scope, itineraryId: null })
    expect(docs.some(d => d.kind === 'invoice')).toBe(false)
  })
})
