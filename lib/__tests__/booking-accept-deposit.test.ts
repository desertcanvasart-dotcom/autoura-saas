import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'
import { acceptedDeposit, partDeposit } from '@/lib/bookings/deposit'
import { applyExtras } from '@/lib/booking-extras'

// A deposit smaller than the one set, accepted by a manager.
const NOW = new Date('2027-01-10T09:00:00Z')
const b = { status: 'pending_deposit', currency: 'EUR', total_amount: 2000, total_paid: 500, deposit_amount: 600, base_total_cost: null, internal_notes: null }

const api = vi.hoisted(() => ({ role: 'manager', booking: null as Record<string, unknown> | null, updated: null as Record<string, unknown> | null, filters: [] as unknown[], moved: false }))
vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({ error: null, tenant_id: 't', role: api.role, user: { id: 'u', email: 'manager@example.com' } }),
  createAdminClient: () => ({
    from: () => {
      let writing = false
      const q: Record<string, unknown> = {}
      q.select = () => q
      q.eq = (k: string, v: unknown) => { if (writing) api.filters.push([k, v]); return q }
      q.update = (u: Record<string, unknown>) => { writing = true; api.updated = u; return q }
      q.maybeSingle = async () => ({ data: writing ? (api.moved ? null : { status: 'confirmed' }) : api.booking, error: null })
      return q
    },
  }),
}))
const accept = async (paid: unknown) => {
  const { POST } = await import('@/app/api/bookings/[id]/accept-deposit/route')
  return (await POST(new Request('http://localhost/x', { method: 'POST', body: JSON.stringify({ paid }) }) as never, { params: Promise.resolve({ id: 'b' }) })).status
}

describe('a part-paid deposit', () => {
  it('is one where something, but not enough, came in', () => {
    expect(partDeposit(b)).toEqual({ paid: 500, deposit: 600, short: 100 })
    expect(partDeposit({ ...b, total_paid: 0 })).toBeNull()
    expect(partDeposit({ ...b, total_paid: 600 })).toBeNull()
    expect(partDeposit({ ...b, status: 'cancelled' })).toBeNull()
    expect(partDeposit({ ...b, total_paid: '500.00', deposit_amount: '612.35' })?.short).toBe(112.35)
  })
  it('once accepted is not brought back by an extra, and says who accepted it', () => {
    const odd = { ...b, total_amount: 1999.99, total_paid: 500 }
    const saved = acceptedDeposit({ ...odd, internal_notes: 'VIP' }, partDeposit(odd)!, 'manager@example.com', NOW)
    expect(saved.deposit_amount).toBe(500)
    expect(saved.internal_notes).toBe('VIP\n2027-01-10: deposit accepted at EUR 500.00 instead of 600.00 by manager@example.com.')
    const after = applyExtras({ currency: 'EUR', totalCost: 1999.99, extrasTotal: 100, depositPercent: saved.deposit_percent, totalPaid: 500 } as never)
    expect(after.deposit_amount).toBeLessThanOrEqual(500)
    expect(after.deposit_amount).toBeGreaterThan(499)
  })
})

describe('POST accept-deposit', () => {
  beforeEach(() => { Object.assign(api, { role: 'manager', booking: { ...b }, updated: null, filters: [], moved: false }) })
  it('sets the deposit, leaves the status to the database, and only on the booking it read', async () => {
    expect(await accept(500)).toBe(200)
    expect(api.updated).toMatchObject({ deposit_amount: 500, deposit_percent: 25 })
    expect(api.updated).not.toHaveProperty('status')
    expect(api.filters).toEqual(expect.arrayContaining([['tenant_id', 't'], ['status', 'pending_deposit'], ['total_paid', 500]]))
  })
  it('refuses another amount, a paid deposit, a booking that moved on, and staff who may not record payments', async () => {
    expect(await accept(400)).toBe(409)
    api.booking = { ...b, total_paid: 600 }
    expect(await accept(600)).toBe(409)
    api.booking = null
    expect(await accept(500)).toBe(404)
    api.booking = { ...b }
    api.role = 'agent'
    expect(await accept(500)).toBe(403)
    expect(api.updated).toBeNull()
    api.role = 'manager'
    api.moved = true
    expect(await accept(500)).toBe(409)
  })
})

describe('in the database', () => {
  let db: PGlite
  beforeAll(async () => {
    db = new PGlite()
    await db.exec(`create role authenticated; create role service_role;
      create table bookings(id int primary key, tenant_id uuid, currency text, status text, total_amount numeric, total_paid numeric, deposit_amount numeric,
        balance_due numeric, confirmation_date date, full_payment_date date, updated_at timestamptz);
      create table booking_payments(id uuid, tenant_id uuid, booking_id uuid, payment_number text, amount numeric, currency text, payment_type text,
        payment_method text, payment_date date, status text, transaction_reference text, notes text, created_by uuid);`)
    await db.exec(fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/388_booking_status_follows_money.sql'), 'utf8'))
  }, 60_000)
  it('lowering the deposit to what was paid confirms the booking and keeps the balance', async () => {
    await db.query(`insert into bookings(id,status,total_amount,total_paid,deposit_amount) values (1,'pending_deposit',2000,500,600)`)
    const read = async () => (await db.query<{ status: string; balance_due: string; confirmation_date: unknown }>('select status, balance_due, confirmation_date from bookings')).rows[0]
    expect((await read()).status).toBe('pending_deposit')
    await db.query('update bookings set deposit_amount = 500')
    const after = await read()
    expect(after).toMatchObject({ status: 'confirmed' })
    expect(Number(after.balance_due)).toBe(1500)
    expect(after.confirmation_date).not.toBeNull()
  })
})
