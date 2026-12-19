import { describe, it, expect } from 'vitest'
import fs from 'fs'
import { cashOfLink, holderKey, holderView, cashLinkUrl } from '@/lib/trip-cash-link'
import { addSpend, type CashBooking } from '@/lib/trip-cash-server'

// docs/plans/TRIP-CASH.md, stage B: the cash holder's own no-login link.

const TOKEN = 'a'.repeat(32)
const T = 't1'
const booking: CashBooking = { id: 'b1', booking_number: 'BK-1', trip_name: 'Nile week', itinerary_id: 'i1', currency: 'USD', start_date: '2027-01-10', end_date: '2027-01-17', status: 'confirmed' }
const float = (o: Record<string, unknown> = {}) => ({ id: 'f1', booking_id: 'b1', holder_role: 'guide', holder_name: 'Omar Demo', currency: 'EGP', planned: 5000, given: 5000, given_on: '2027-01-09', settle_how: null, settle_amount: null, settled_at: null, ...o })

/** A Supabase stand-in: each table answers with its rows; records what is written. */
function fakeDb(tables: Record<string, unknown[]>, single: Record<string, unknown> = {}) {
  const writes: Array<{ table: string; op: string; row?: unknown }> = []
  const from = (table: string) => {
    const q: Record<string, unknown> = {}
    const result = () => ({ data: tables[table] ?? [], error: null })
    for (const m of ['select', 'eq', 'neq', 'is', 'in', 'order', 'limit', 'gte', 'lte', 'not']) q[m] = () => q
    q.maybeSingle = async () => ({ data: table in single ? single[table] : (tables[table] ?? [])[0] ?? null, error: null })
    q.single = async () => ({ data: (tables[table] ?? [])[0] ?? null, error: null })
    q.insert = (row: unknown) => { writes.push({ table, op: 'insert', row }); tables[table] = [row]; return q }
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve(result()).then(ok)
    return q
  }
  return { db: { from, storage: { from: () => ({ remove: async () => ({}) }) } } as never, writes }
}

describe('the link', () => {
  it('opens nothing for a malformed, unknown or stopped token', async () => {
    expect(await cashOfLink(fakeDb({}).db, 'short')).toBeNull()
    expect(await cashOfLink(fakeDb({ trip_cash_links: [] }).db, TOKEN)).toBeNull()
    const src = fs.readFileSync('lib/trip-cash-link.ts', 'utf8')
    expect(src).toContain(".is('revoked_at', null)")
    expect(src).toContain('isValidCashToken(token)')
  })

  it('opens nothing on a cancelled booking', async () => {
    const { db } = fakeDb({ trip_cash_links: [{ tenant_id: T, booking_id: 'b1', holder_role: 'guide', holder_name: 'Omar Demo' }], bookings: [{ ...booking, status: 'cancelled' }], trip_cash_floats: [float()] })
    expect(await cashOfLink(db, TOKEN)).toBeNull()
  })

  it('is one person\'s cash only: same role and name, any case and spaces', async () => {
    const { db } = fakeDb({
      trip_cash_links: [{ tenant_id: T, booking_id: 'b1', holder_role: 'guide', holder_name: ' omar demo ' }],
      bookings: [booking],
      trip_cash_floats: [float(), float({ id: 'f2', currency: 'USD', given: 100 }), float({ id: 'f3', holder_name: 'Someone Else' })],
      trip_cash_spends: [],
    })
    const c = await cashOfLink(db, TOKEN)
    expect(c?.floats.map(f => f.id)).toEqual(['f1', 'f2'])
    expect(holderKey('guide', ' Omar Demo ')).toBe(holderKey('guide', 'omar demo'))
    expect(cashLinkUrl('https://app.example.com/', TOKEN)).toBe(`https://app.example.com/cash/${TOKEN}`)
  })
})

describe('what the holder sees', () => {
  it('their cash, with what waits counted as spent from their pocket, and nothing about the price or the client', async () => {
    const { db } = fakeDb({ tenants: [{ company_name: 'Demo Tours', trip_cash_receipt_over: { EGP: 1000 } }] })
    const view = await holderView(db, {
      tenantId: T, booking, holder: { role: 'guide', name: 'Omar Demo' }, floats: [float()],
      spends: [
        { id: 's1', float_id: 'f1', spent_on: '2027-01-10', description: 'Karnak tickets', amount: 1200, receipt_path: 'x', entered_via: 'office', status: 'accepted' },
        { id: 's2', float_id: 'f1', spent_on: '2027-01-11', description: 'Lunch', amount: 800, receipt_path: null, entered_via: 'holder', status: 'waiting' },
        { id: 's3', float_id: 'f1', spent_on: '2027-01-11', description: 'Typo', amount: 50, receipt_path: null, entered_via: 'holder', status: 'rejected' },
      ],
    })
    expect(view.cash).toEqual([{ id: 'f1', currency: 'EGP', given: 5000, spent: 1200, waiting: 800, left: 3000, settled: false }])
    expect(view.lines.map(l => [l.what, l.status, l.theirs])).toEqual([['Karnak tickets', 'accepted', false], ['Lunch', 'waiting', true], ['Typo', 'rejected', true]])
    const shown = JSON.stringify(view)
    for (const hidden of ['itinerary_id', 'receipt_path', 'planned', 'USD']) expect(shown).not.toContain(hidden)
  })
})

describe('a payment from the link', () => {
  it('waits for the office and files no cost', async () => {
    const { db, writes } = fakeDb({ tenants: [{ trip_cash_receipt_over: { EGP: 1000 } }], trip_cash_spends: [] })
    const r = await addSpend(db, T, float() as never, booking, { description: 'Water', amount: 120, spentOn: '2027-01-10', serviceId: null, file: null }, { via: 'holder' })
    expect(r.ok).toBe(true)
    expect(writes.map(w => w.table)).toEqual(['trip_cash_spends'])
    expect(writes[0].row).toMatchObject({ entered_via: 'holder', status: 'waiting', expense_id: null, entered_by: null })
  })

  it('above the company\'s amount it needs the receipt photo, as from the office', async () => {
    const { db, writes } = fakeDb({ tenants: [{ trip_cash_receipt_over: { EGP: 1000 } }] })
    const r = await addSpend(db, T, float() as never, booking, { description: 'Felucca', amount: 1500, spentOn: '2027-01-10', serviceId: null, file: null }, { via: 'holder' })
    expect(r).toMatchObject({ ok: false, status: 400 })
    expect(writes).toEqual([])
  })

  it('never on settled cash', async () => {
    const { db } = fakeDb({})
    const r = await addSpend(db, T, float({ settled_at: '2027-01-20T10:00:00Z', settle_how: 'returned' }) as never, booking, { description: 'Late', amount: 10, spentOn: '2027-01-18', serviceId: null, file: null }, { via: 'holder' })
    expect(r).toMatchObject({ ok: false })
  })
})

describe('the office decides', () => {
  it('accepting claims the line first, so two clicks file one cost; settling waits for every decision', () => {
    const server = fs.readFileSync('lib/trip-cash-server.ts', 'utf8')
    expect(server).toMatch(/update\(\{ status: 'accepted'[^)]*\}\)\s*\n?\s*\.eq\('id', spendId\)\.eq\('tenant_id', tenantId\)\.eq\('status', 'waiting'\)/)
    const settle = fs.readFileSync('app/api/trip-cash/[floatId]/route.ts', 'utf8')
    expect(settle).toContain("x.status === 'waiting'")
  })

  it('the holder\'s routes ignore a service they name, and may take back only their own waiting line', () => {
    expect(fs.readFileSync('app/api/cash/[token]/spends/route.ts', 'utf8')).toContain("form.delete('service_id')")
    const del = fs.readFileSync('app/api/cash/[token]/spends/[spendId]/route.ts', 'utf8')
    expect(del).toContain("s.entered_via !== 'holder'")
    expect(del).toContain(".eq('status', 'waiting')")
  })

  it('migration 546: one active link per person per booking, written by the server only', () => {
    const sql = fs.readFileSync('supabase/migrations/546_trip_cash_links.sql', 'utf8')
    expect(sql).toContain('ON public.trip_cash_links (booking_id, holder_role, lower(btrim(holder_name)))\n  WHERE revoked_at IS NULL')
    expect(sql).toContain('REVOKE INSERT, UPDATE, DELETE ON public.trip_cash_links FROM anon, authenticated')
  })
})

describe('the number saved on new cash (stage C needs it)', () => {
  it('their other cash first, then their record on the trip; none when unknown', async () => {
    const { knownPhone } = await import('@/lib/trip-cash-link')
    const floats = [{ holder_role: 'guide', holder_name: 'Omar Demo ', holder_phone: '+201001234567' }]
    const people = [{ role: 'guide', name: 'Sara Demo', phone: '0100 765 4321' }]
    expect(knownPhone('guide', 'omar demo', floats, people)).toBe('+201001234567')
    expect(knownPhone('guide', 'Sara Demo', floats, people)).toBe('0100 765 4321')
    expect(knownPhone('hotel_rep', 'Omar Demo', floats, people)).toBeNull()
    expect(knownPhone('guide', 'Nobody', [{ ...floats[0], holder_phone: null }], [])).toBeNull()
  })
  it('the panel lets the office add or change it, and adding cash fills it in', () => {
    const panel = fs.readFileSync('components/booking/TripCashPanel.tsx', 'utf8')
    expect(panel).toContain('function HolderPhone(')
    expect(panel).toContain("json('PATCH', { holder_phone: value.trim() })")
    const route = fs.readFileSync('app/api/bookings/[id]/trip-cash/route.ts', 'utf8')
    expect(route).toContain('knownPhone(role, name,')
    const link = fs.readFileSync('app/api/bookings/[id]/trip-cash/link/route.ts', 'utf8')
    expect(link).toContain('whatsappRecipient(')
  })
})
