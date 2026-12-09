import { describe, it, expect, beforeAll } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

// Migrations 518 and 519 on the whole schema: the trip carries its quote's
// sale; a confirmed booking uses its quote's coupon.

const DIR = path.join(process.cwd(), 'supabase/migrations')
const STUBS = `
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), email TEXT, raw_user_meta_data JSONB, banned_until TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW());
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$SELECT 'authenticated'$$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$SELECT '{}'::jsonb$$;
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id TEXT PRIMARY KEY, name TEXT, public BOOLEAN DEFAULT false);
CREATE TABLE storage.objects (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id TEXT, name TEXT, owner UUID);
CREATE SCHEMA extensions;
`
let db: PGlite
let T: string, OTHER: string
let n = 0
const one = async <R,>(q: string, p: unknown[] = []) => (await db.query<R>(q, p)).rows[0]
const id = async (q: string, p: unknown[] = []) => (await one<{ id: string }>(`${q} returning id`, p)).id

const SALE = { name: 'Winter', discount: 150, ends_on: '2099-12-20', regular: {} }
const trip = () => id(`insert into itineraries (tenant_id, itinerary_code, client_name, trip_name, start_date, end_date, currency) values ($1,$2,'P','Trip','2099-12-30','2099-12-31','EUR')`, [T, `I${++n}`])
const quote = (itinerary: string, o: { sale?: unknown; currency?: string } = {}) =>
  id(`insert into b2c_quotes (tenant_id, itinerary_id, quote_number, num_travelers, tier, total_cost, margin_percent, selling_price, price_per_person, currency, status, sale)
    values ($1,$2,$3,2,'standard',700,40,850,425,$4,'draft',$5)`, [T, itinerary, `Q${++n}`, o.currency ?? 'EUR', o.sale === undefined ? SALE : o.sale])
const book = (itinerary: string, quoteId: string | null = null) =>
  id(`insert into bookings (tenant_id, itinerary_id, quote_id, quote_type, booking_number, booking_date, trip_name, start_date, end_date, total_days, num_travelers, total_amount, currency, deposit_amount, total_paid, balance_due, status)
    values ($1,$2,$3,$4,$5,current_date,'Trip','2099-12-30','2099-12-31',2,2,850,'EUR',100,0,850,'pending_deposit')`, [T, itinerary, quoteId, quoteId && 'b2c', `B${++n}`])
const tripSale = async (i: string) => (await one<{ sale: unknown }>('select sale from itineraries where id=$1', [i])).sale
const set = (q: string, what: string) => db.exec(`update b2c_quotes set ${what} where id='${q}'`)

beforeAll(async () => {
  db = new PGlite()
  await db.exec(STUBS)
  for (const file of readdirSync(DIR).filter(f => f.endsWith('.sql')).sort()) {
    // The few that need Supabase itself are listed in migration-replay.test.ts.
    try { await db.exec(readFileSync(path.join(DIR, file), 'utf8')) } catch (e) {
      if (file.startsWith('518') || file.startsWith('519')) throw e
      await db.exec('ROLLBACK').catch(() => undefined)
    }
  }
  T = await id(`insert into tenants (company_name) values ('Sale Co')`)
  OTHER = await id(`insert into tenants (company_name) values ('Other Co')`)
}, 60_000)

describe('518: the sale on the trip follows its quote', () => {
  it('while it is open, once accepted, and gone when closed', async () => {
    const i = await trip()
    const q = await quote(i)
    expect(await tripSale(i)).toEqual({ name: 'Winter', discount: 150, until: '2099-12-20' })
    await set(q, `status='accepted'`)
    expect(await tripSale(i)).toEqual({ name: 'Winter', discount: 150, until: null })
    await set(q, `status='rejected'`)
    expect(await tripSale(i)).toBeNull()
  })
  it('the accepted quote wins over a newer draft; taking the sale off or deleting the quote clears it', async () => {
    const i = await trip()
    const q = await quote(i)
    await set(q, `status='accepted'`)
    const newer = await quote(i, { sale: null })
    expect(await tripSale(i)).toMatchObject({ discount: 150 })
    await set(q, `sale=null`)
    expect(await tripSale(i)).toBeNull()
    await set(newer, `sale='{"name":"B","discount":9,"ends_on":"2099-01-01"}'`)
    await db.query('delete from b2c_quotes where id=$1', [q])
    expect(await tripSale(i)).toMatchObject({ name: 'B' })
    await db.query('delete from b2c_quotes where id=$1', [newer])
    expect(await tripSale(i)).toBeNull()
  })
  it('a quote in another currency than its trip takes nothing off it', async () => {
    const i = await trip()
    await quote(i, { currency: 'USD' })
    expect(await tripSale(i)).toBeNull()
  })
  it('a booked trip keeps the sale it was booked at, whatever happens to the quote', async () => {
    for (const fromQuote of [true, false]) {
      const i = await trip()
      const q = await quote(i)
      if (fromQuote) await set(q, `status='accepted'`)
      await book(i, fromQuote ? q : null)
      expect(await tripSale(i)).toEqual({ name: 'Winter', discount: 150 })
      await set(q, `status='expired'`)
      expect(await tripSale(i)).toEqual({ name: 'Winter', discount: 150 })
    }
  })
  it('a trip booked after the sale ended is at the regular price', async () => {
    const i = await trip()
    await quote(i, { sale: { ...SALE, ends_on: '2020-01-01' } })
    await book(i)
    expect(await tripSale(i)).toBeNull()
  })
  it('deleting the trip still works', async () => {
    const i = await trip()
    await quote(i)
    await db.query('delete from itineraries where id=$1', [i])
    expect(await one('select 1 from itineraries where id=$1', [i])).toBeUndefined()
  })
})

describe('518: going back to an older version', () => {
  it('brings its sale with its price', async () => {
    const i = await trip()
    const q = await quote(i)
    await db.query('select create_b2c_quote_version($1, null, $2)', [q, 'a'])
    await set(q, `sale=null, selling_price=1000`)
    await db.query('select create_b2c_quote_version($1, null, $2)', [q, 'b'])
    await db.query('select revert_b2c_quote_to_version($1, 1, null)', [q])
    expect(await one('select selling_price::float, sale from b2c_quotes where id=$1', [q])).toEqual({ selling_price: 850, sale: SALE })
    await db.query('select revert_b2c_quote_to_version($1, 2, null)', [q])
    expect(await one('select selling_price::float, sale from b2c_quotes where id=$1', [q])).toEqual({ selling_price: 1000, sale: null })
    expect(await tripSale(i)).toBeNull()
  })
})

describe('518: saving a sale', () => {
  const body = { name: 'Flash', kind: 'percent', value: 10, currency: null, starts_on: '2026-12-10', ends_on: '2026-12-12', travel_from: null, travel_to: null }
  const save = async (p: string | null, tours: string[], tenant = T, o = {}) =>
    (await one<{ id: string }>('select save_tour_promotion($1,$2,null,$3,$4) id', [tenant, p, { ...body, ...o }, tours])).id
  const tour = (tenant: string) => id(`insert into tour_templates (tenant_id, template_code, template_name, duration_days) values ($1,$2,'Tour',1)`, [tenant, `T${++n}`])
  const toursOf = async (p: string) => (await db.query<{ t: string }>('select tour_template_id t from tour_promotion_tours where promotion_id=$1', [p])).rows.map(r => r.t)

  it('with the company\'s own tours only, replaced on the next save', async () => {
    const [a, b, foreign] = [await tour(T), await tour(T), await tour(OTHER)]
    const p = await save(null, [a, foreign])
    expect(await toursOf(p)).toEqual([a])
    await save(p, [b])
    expect(await toursOf(p)).toEqual([b])
    await expect(save(p, [foreign], OTHER)).rejects.toThrow('Sale not found')
  })
  it('refuses what is not a sale', async () => {
    for (const wrong of [{ value: 100 }, { value: 0 }, { kind: 'fixed' }, { ends_on: '2026-12-01' }, { name: ' ' }]) await expect(save(null, [], T, wrong)).rejects.toThrow()
  })
  it('only the server writes sales', async () => {
    const can = (role: string, what: string) => one<{ ok: boolean }>(`select has_table_privilege($1, 'tour_promotions', $2) ok`, [role, what]).then(r => r.ok)
    expect([await can('authenticated', 'insert'), await can('authenticated', 'update'), await can('anon', 'select')]).toEqual([false, false, false])
  })
})

describe('519: coupons', () => {
  const body = { name: 'News', kind: 'percent', value: 10, currency: null, starts_on: '2026-12-10', ends_on: '2099-12-12', travel_from: null, travel_to: null }
  const save = async (o: Record<string, unknown>, tours: string[] = [], tenant = T) =>
    (await one<{ id: string }>('select save_tour_promotion($1,null,null,$2,$3) id', [tenant, { ...body, ...o }, tours])).id
  const tour = () => id(`insert into tour_templates (tenant_id, template_code, template_name, duration_days) values ($1,$2,'Tour',1)`, [T, `C${++n}`])
  const usesOf = async (p: string) => (await db.query<{ booking_id: string }>('select booking_id from tour_promotion_uses where promotion_id=$1', [p])).rows.map(r => r.booking_id)
  const status = (b: string, s: string) => db.query('update bookings set status=$2 where id=$1', [b, s])

  it('a code is kept with its limit; "all tours" keeps no tour list', async () => {
    const t = await tour()
    const p = await save({ code: 'NEWS10', all_tours: true, max_uses: 20 }, [t])
    expect(await one('select code, all_tours, max_uses from tour_promotions where id=$1', [p])).toEqual({ code: 'NEWS10', all_tours: true, max_uses: 20 })
    expect((await db.query('select 1 from tour_promotion_tours where promotion_id=$1', [p])).rows).toHaveLength(0)
  })
  it('a code is unique in the company, not across companies', async () => {
    await save({ code: 'ONCE' })
    await expect(save({ code: 'ONCE' })).rejects.toThrow()
    await expect(save({ code: 'ONCE' }, [], OTHER)).resolves.toBeTruthy()
  })
  it('refuses a bad code, and "all tours" or a limit on a sale', async () => {
    for (const wrong of [{ code: 'lower' }, { code: 'A B' }, { code: 'AB' }, { all_tours: true }, { max_uses: 5 }, { code: 'ZERO', max_uses: 0 }]) {
      await expect(save(wrong)).rejects.toThrow()
    }
  })
  it('a confirmed booking uses its quote\'s coupon; cancelled, it gives it back', async () => {
    const p = await save({ code: 'USEME' })
    const i = await trip()
    const q = await quote(i, { sale: { ...SALE, promotion_id: p, code: 'USEME' } })
    const b = await book(i, q)
    expect(await usesOf(p)).toEqual([])
    await status(b, 'confirmed')
    expect(await usesOf(p)).toEqual([b])
    await status(b, 'paid_full')
    expect(await usesOf(p)).toEqual([b])
    await status(b, 'cancelled')
    expect(await usesOf(p)).toEqual([])
  })
  it('a plain sale is never counted as a use', async () => {
    const p = await save({})
    const i = await trip()
    const b = await book(i, await quote(i, { sale: { ...SALE, promotion_id: p } }))
    await status(b, 'confirmed')
    expect(await usesOf(p)).toEqual([])
  })
  it('only the server writes uses', async () => {
    const r = await one<{ ok: boolean }>(`select has_table_privilege('authenticated', 'tour_promotion_uses', 'insert') ok`)
    expect(r.ok).toBe(false)
  })
})
