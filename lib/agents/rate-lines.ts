// ============================================
// GET /api/v1/rates/tours/<id>/lines — a tour, line by line, at the rates
// ============================================
// Permissions rates:read AND rates:cost:read. For a company that shows its
// customers, or its own other system, what a tour is made of: every service
// the engine charges for one group, each at the rate stored in Rates, before
// any margin, markup by type or season.
//
// The engine decides WHAT is charged (which vehicle, which guide, which fees)
// and names the rate row behind each line (traceSources). The FIGURES are then
// read from those rows, not from the engine: the engine works in the company's
// rates currency and rounds meals to whole units, and a line here must state
// the rate exactly as it was typed, with the one conversion made from it. The
// two are compared, so a line never shows a rate the engine did not charge.
//
// Never guessed: a service with no rate, a figure that is not the company's own
// (the default for water, built in or shared) or a kind of service this call
// does not itemise (hotel nights, cruises, tickets, land packages) is a hole,
// and `complete` is false.
//
// Money is sent as decimal strings. For every line:
//   unit_rate = original.unit_rate × fx.rate, half-up to the cent
//   amount    = quantity × unit_rate, exactly
//
// Like lib/agents/quotes.ts, rates are read with the server's own client,
// filtered by the company the token belongs to; the tour is first checked
// through the agent's own transaction.

import type { PoolClient } from 'pg'
import type { AgentContext, HandlerResult } from './db'
import { fail } from './http'
import { isUuid } from './queries'
import { adminDb } from '@/lib/supabase-server'
import { calculateDayBasedPricing, type DayPricingResult, type LineSource, type PricedService } from '@/lib/auto-pricing-service'
import { withQueryMemo } from '@/lib/pricing/query-memo'
import { resolveEntranceRate } from '@/lib/pricing/entrance-rate'
import { priceDayActivity, type ActivityRow } from '@/lib/pricing/day-activity'
import { carCost, onRequestIn } from '@/lib/pricing/people-prices'
import { priceByBasis, toPricingBasis, unitsFor } from '@/lib/pricing/pricing-basis'
import { rateOf, type GuideRateRow } from '@/lib/guides/guide-language'
import { pickWaterRow } from '@/lib/fixed-costs'
import { convertCurrency, ratesForTenant, SUPPORTED_CURRENCIES, type ExchangeRate } from '@/lib/currency'
import { DEFAULT_RUN_CURRENCY } from '@/lib/rates/run-currency'
import { tierLadderForTenant, vehicleBandsForTenant } from '@/lib/vocabulary-server'
import { slugifyKey } from '@/lib/vocabulary'

export const CONTRACT_VERSION = 1
export const MAX_LINES_PAX = 100

type Row = Record<string, unknown>
type Table = LineSource['table'] | 'fixed_daily_costs'
export type QuantityRule = 'per_person' | 'per_group' | 'per_vehicle' | 'per_unit'

const KIND: Record<Table, string> = {
  entrance_fees: 'entrance', guide_rates: 'guide', transportation_rates: 'transport', meal_rates: 'meal',
  tipping_rates: 'tipping', activity_rates: 'activity', airport_staff_rates: 'assistance',
  hotel_staff_rates: 'assistance', fixed_daily_costs: 'water',
}

// ---------- the request ----------

export interface LinesRequest {
  tier: string
  pax: number
  from: string
  to: string
  basis: 'eu' | 'other'
  currency: string
}

const FIELDS = ['tier', 'pax', 'from', 'to', 'basis', 'currency'] as const

const isDate = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v

export function parseLinesRequest(q: URLSearchParams): { ok: true; req: LinesRequest } | { ok: false; error: string } {
  for (const key of q.keys()) {
    if (!(FIELDS as readonly string[]).includes(key)) return { ok: false, error: `Unknown parameter: ${key.slice(0, 40)}.` }
    if (q.getAll(key).length > 1) return { ok: false, error: `${key} is given more than once.` }
  }
  const v = (k: typeof FIELDS[number]) => q.get(k) ?? ''
  if (!v('tier')) return { ok: false, error: 'tier is required: one of your tiers.' }
  const pax = Number(v('pax'))
  if (!/^\d+$/.test(v('pax')) || pax < 1 || pax > MAX_LINES_PAX) return { ok: false, error: `pax is a whole number from 1 to ${MAX_LINES_PAX}.` }
  if (!isDate(v('from')) || !isDate(v('to'))) return { ok: false, error: 'from and to are dates, YYYY-MM-DD.' }
  if (v('to') < v('from')) return { ok: false, error: 'to is before from.' }
  const basis = v('basis')
  if (basis !== 'eu' && basis !== 'other') return { ok: false, error: 'basis is eu (EU passports) or other.' }
  if (!(SUPPORTED_CURRENCIES as readonly string[]).includes(v('currency'))) return { ok: false, error: `currency is one of ${SUPPORTED_CURRENCIES.join(', ')}.` }
  return { ok: true, req: { tier: v('tier'), pax, from: v('from'), to: v('to'), basis, currency: v('currency') } }
}

// ---------- money ----------

const FX_DECIMALS = 12

/** A stored figure as whole cents, or null when it has more than two decimals. */
export function toCents(n: number): bigint | null {
  if (!Number.isFinite(n) || n < 0) return null
  const cents = Math.round(n * 100)
  return Math.abs(n * 100 - cents) < 1e-6 ? BigInt(cents) : null
}

export function centsText(c: bigint): string {
  const s = c.toString().padStart(3, '0')
  return `${s.slice(0, -2)}.${s.slice(-2)}`
}

/** cents × a decimal-string rate of FX_DECIMALS places, half-up to the cent. */
export function convertCents(cents: bigint, rate: string): bigint {
  const scale = BigInt(10) ** BigInt(FX_DECIMALS)
  return (cents * BigInt(rate.replace('.', '')) + scale / BigInt(2)) / scale
}

// ---------- the exchange rate, and where it came from ----------

export type FxRow = ExchangeRate & { source?: string | null; api_fetched_at?: string | null; set_at?: string | null }

/** The stored pairs convertCurrency uses: the pair, its reverse, or both legs through EUR. */
function legs(from: string, to: string, rates: FxRow[]): FxRow[] | null {
  const pair = rates.find(r => r.base_currency === from && r.target_currency === to && r.is_active)
    ?? rates.find(r => r.base_currency === to && r.target_currency === from && r.is_active)
  if (pair) return [pair]
  if (from === 'EUR' || to === 'EUR') return null
  const a = legs(from, 'EUR', rates), b = legs('EUR', to, rates)
  return a && b ? [...a, ...b] : null
}

export interface Fx { from: string; to: string; rate: string; source: string; rate_date: string; set_by: string | null }

/** null = there is no usable rate with a known date. Dated by its OLDEST leg. */
export function fxFor(from: string, to: string, rates: FxRow[], company: string): Fx | null {
  const used = legs(from, to, rates)
  const value = used && convertCurrency(1, from, to, rates)
  if (!used || value === null || !Number.isFinite(value) || value <= 0) return null
  const rate = value.toFixed(FX_DECIMALS)
  if (!/[1-9]/.test(rate)) return null
  const dates: string[] = []
  const sources = new Set<string>()
  let own = false
  for (const r of used) {
    const at = r.source === 'api' ? r.api_fetched_at : (r.set_at ?? r.last_updated_at)
    if (!at || Number.isNaN(Date.parse(at))) return null
    dates.push(new Date(at).toISOString().slice(0, 10))
    if (r.tenant_id) own = true
    sources.add(r.tenant_id ? company : r.source === 'api' ? 'ExchangeRate-API' : 'Autoura')
  }
  return { from, to, rate, source: [...sources].join(' and '), rate_date: dates.sort()[0], set_by: own ? company : null }
}

// ---------- one line ----------

/** The rate on the row for this group, as stored, and how it is counted. */
export function chargeOf(table: Table, row: Row, req: Pick<LinesRequest, 'pax' | 'basis'>): { figure: number; rule: QuantityRule; quantity: number } | null {
  const eu = req.basis === 'eu'
  const person = { rule: 'per_person' as const, quantity: req.pax }
  const group = { rule: 'per_group' as const, quantity: 1 }
  const num = (v: unknown) => (v === null || v === undefined || v === '' ? NaN : Number(v))
  const of = (figure: number | null, how: { rule: QuantityRule; quantity: number }) =>
    figure !== null && Number.isFinite(figure) ? { figure, ...how } : null

  switch (table) {
    case 'entrance_fees': return of(resolveEntranceRate(row, eu), person)
    case 'guide_rates': return of(rateOf(row as unknown as GuideRateRow), group)
    // A jeep: the price for this many people, every car it takes.
    case 'transportation_rates': return of(carCost(row, req.pax).cost, { rule: 'per_vehicle', quantity: 1 })
    case 'meal_rates': return of(num(row.base_rate_eur), person)
    case 'tipping_rates': return of(num(row.rate_eur), String(row.rate_unit ?? '').trim().toLowerCase() === 'per_person' ? person : group)
    case 'fixed_daily_costs': return of(num(row.cost_per_person_per_day), person)
    case 'activity_rates': {
      const a = row as unknown as ActivityRow
      const line = priceDayActivity(a, req.pax, eu, '')
      if (!line) return null
      return of(line.unitCost, line.isPerPax ? person
        : a.pricing_type === 'per_unit' ? { rule: 'per_unit', quantity: unitsFor(req.pax, a.max_capacity) } : group)
    }
    case 'airport_staff_rates':
    case 'hotel_staff_rates': {
      const basis = toPricingBasis(row.pricing_type) ?? 'flat'
      const { quantity } = priceByBasis(1, basis, req.pax, row.max_capacity as number | null)
      return of(num(row.rate_eur), basis === 'per_person' ? person : basis === 'per_unit' ? { rule: 'per_unit', quantity } : group)
    }
  }
}

/** Does the row still hold what the engine charged? Meals are whole units there. */
function sameFigure(table: Table, engine: number, row: number): boolean {
  const slack = Math.max(0.01, row * 0.005) + (table === 'meal_rates' ? 0.5 : 0)
  return Math.abs(engine - row) <= slack
}

interface Line {
  line_key: string
  day_number: number
  kind: string
  rate_table: Table
  rate_id: string
  rate_updated_at: string | null
  service_code: string | null
  label: string
  supplier: { id: string; name: string } | null
  quantity_rule: QuantityRule
  quantity: number
  vehicle: { type: string; capacity_min: number; capacity_max: number } | null
  original: { currency: string; unit_rate: string }
  fx: Fx | null
  unit_rate: string
  amount: string
  valid_from: string | null
  valid_to: string | null
  official_url: string | null
}

export interface LinesInput {
  req: LinesRequest
  company: string
  /** What a rate with no currency of its own is in. */
  runCurrency: string
  result: Pick<DayPricingResult, 'services' | 'lineSources' | 'groupHoles'>
  /** Rate rows as stored, by `table:id`. */
  rows: Map<string, Row>
  /** The company's OWN water row. The shared one is seeded at a default figure,
   *  so it is nobody's rate. */
  water: Row | undefined
  suppliers: Map<string, string>
  bands: Array<{ key: string; min_pax: number; max_pax: number }>
  fxRates: FxRow[]
}

const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
const iso = (v: unknown) => (text(v) && !Number.isNaN(Date.parse(v as string)) ? new Date(v as string).toISOString() : null)
const day = (v: unknown) => text(v)?.slice(0, 10) ?? null

/** Pure: the engine's lines at the stored rates, and everything that could not be stated. */
export function buildLines(input: LinesInput): { complete: boolean; holes: Array<{ message: string; day_number: number | null }>; lines: Line[] } {
  const { req, result } = input
  const holes = (result.groupHoles ?? []).map(h => ({ message: h.message, day_number: h.dayNumber ?? null }))
  const lines: Line[] = []
  const used = new Map<string, number>()

  const sourceOf = (s: PricedService): { table: Table; row: Row | undefined; times: number } | null => {
    if (s.serviceType === 'water') return input.water ? { table: 'fixed_daily_costs', row: input.water, times: s.quantity } : null
    const src = result.lineSources?.get(s.id)
    return src ? { table: src.table, row: input.rows.get(`${src.table}:${src.id}`), times: src.times } : null
  }

  for (const s of result.services) {
    if (s.unpriced || s.excluded || s.included || s.isOptional) continue
    const hole = (message: string) => holes.push({ message: `${s.serviceName}: ${message}`, day_number: s.dayNumber })
    const src = sourceOf(s)
    if (!src) {
      if (s.lineTotal === 0) continue // shown at 0 because another line pays for it
      hole(s.serviceType === 'water' ? 'you have no rate of your own, so quotes use a default figure. Set it in Rates → Fixed costs.'
        : s.serviceType === 'guide' ? "priced from a guide's own daily rate, not a rate card. Add one in Rates → Guides."
        : 'this call does not itemise this kind of service.')
      continue
    }
    const { table, row, times } = src
    const charge = row && chargeOf(table, row, req)
    if (!row || !charge) { hole('its rate changed while it was being read. Ask again.'); continue }
    // Only a site can be free; anywhere else 0 means there is nothing to charge.
    if (charge.figure === 0 && table !== 'entrance_fees') continue

    const currency = (text(row.rate_currency) ?? input.runCurrency).toUpperCase()
    const inRun = convertCurrency(charge.figure, currency, input.runCurrency, input.fxRates)
    // A per-person tip's unit holds every time it is charged.
    const engineUnit = table === 'tipping_rates' && s.isPerPax ? s.unitCost / times : s.unitCost
    if (inRun === null || !sameFigure(table, engineUnit, inRun)) { hole('its rate changed in the last few minutes. Ask again shortly.'); continue }

    const original = toCents(charge.figure)
    if (original === null) { hole('its rate has more than two decimals. Round it in Rates.'); continue }
    const fx = currency === req.currency ? null : fxFor(currency, req.currency, input.fxRates, input.company)
    if (currency !== req.currency && !fx) { hole(`there is no exchange rate from ${currency} to ${req.currency}.`); continue }

    let vehicle: Line['vehicle'] = null
    if (table === 'transportation_rates') {
      const type = text(row.vehicle_type) ?? ''
      const band = input.bands.find(b => slugifyKey(b.key) === slugifyKey(type))
      const max = Number(row.capacity_max ?? band?.max_pax ?? 0)
      if (!type || !(max > 0)) { hole('its vehicle does not say how many people it seats. Set it in Rates → Transportation.'); continue }
      vehicle = { type, capacity_min: Number(row.capacity_min ?? band?.min_pax ?? 1), capacity_max: max }
    }

    const unit = fx ? convertCents(original, fx.rate) : original
    const supplierId = text(row.supplier_id)
    const supplierName = supplierId ? input.suppliers.get(supplierId) : undefined
    const id = String(row.id)
    // Charged several times (two transfers' tips, water on three days): one line each.
    for (let n = 0; n < times; n++) {
      const base = `d${s.dayNumber}-${KIND[table]}-${id}`
      const seen = (used.get(base) ?? 0) + 1
      used.set(base, seen)
      lines.push({
        line_key: seen === 1 ? base : `${base}-${seen}`,
        day_number: s.dayNumber,
        kind: KIND[table],
        rate_table: table,
        rate_id: id,
        rate_updated_at: iso(row.updated_at) ?? iso(row.created_at),
        service_code: text(row.service_code),
        label: table === 'fixed_daily_costs' ? 'Bottled water' : s.serviceName,
        supplier: supplierId && supplierName ? { id: supplierId, name: supplierName } : null,
        quantity_rule: charge.rule,
        quantity: charge.quantity,
        vehicle,
        original: { currency, unit_rate: centsText(original) },
        fx,
        unit_rate: centsText(unit),
        amount: centsText(unit * BigInt(charge.quantity)),
        valid_from: day(row.rate_valid_from),
        valid_to: day(row.rate_valid_to),
        official_url: table === 'entrance_fees' ? text(row.official_url) : null,
      })
    }
  }
  return { complete: holes.length === 0 && lines.length > 0, holes, lines }
}

// ---------- the call ----------

const DATED = 'rate_valid_from, rate_valid_to'
/** What a line is read from, per table (chargeOf and buildLines). */
export const COLUMNS: Record<LineSource['table'], string> = {
  entrance_fees: `eur_rate, non_eur_rate, service_code, supplier_id, official_url, ${DATED}`,
  guide_rates: `full_day_rate, base_rate_eur, service_code, supplier_id, ${DATED}`,
  transportation_rates: 'base_rate_eur, people_prices, vehicle_type, capacity_min, capacity_max, supplier_id',
  meal_rates: `base_rate_eur, service_code, supplier_id, ${DATED}`,
  tipping_rates: 'rate_eur, rate_unit, service_code',
  activity_rates: `activity_name, pricing_type, base_rate_eur, base_rate_non_eur, unit_label, max_capacity, tiers, service_code, supplier_id, ${DATED}`,
  airport_staff_rates: 'rate_eur, pricing_type, max_capacity, service_code, supplier_id',
  hotel_staff_rates: 'rate_eur, pricing_type, max_capacity, service_code, supplier_id',
}

/** Swappable in tests. */
export const engine = { price: calculateDayBasedPricing }

async function read(what: string, q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<Row[]> {
  const { data, error } = await q
  if (error) throw new Error(`${what}: ${error.message}`)
  return (data ?? []) as Row[]
}

export async function tourRateLines(tx: PoolClient, ctx: AgentContext, id: string, query: URLSearchParams): Promise<HandlerResult> {
  if (!ctx.scopes.includes('rates:cost:read')) return fail(403, 'missing_scope', 'This call also needs the permission rates:cost:read (See costs and margins).')
  if (!isUuid(id)) return fail(400, 'bad_id', 'The tour id is not a valid id.')
  const parsed = parseLinesRequest(query)
  if (!parsed.ok) return fail(400, 'invalid', parsed.error)
  const req = parsed.req
  const tenantId = ctx.tenantId

  const tour = (await tx.query<{ template_name: string; updated_at: Date | string | null }>(
    'select template_name, coalesce(updated_at, created_at) as updated_at from public.tour_templates where id = $1 and tenant_id = $2', [id, tenantId])).rows[0]
  if (!tour) return fail(404, 'not_found', 'No such tour in this company.')
  const company = (await tx.query<{ company_name: string; rates_currency: string | null }>(
    'select company_name, rates_currency from public.tenants where id = $1', [tenantId])).rows[0]
  if (!company) throw new Error('the company could not be read')
  const runCurrency = company.rates_currency || DEFAULT_RUN_CURRENCY

  const db = adminDb()
  const tiers = await tierLadderForTenant(db as never, tenantId)
  if (!tiers.includes(req.tier)) return fail(404, 'unknown_tier', `No such tier in this company. It has: ${tiers.join(', ')}.`)

  const result = await withQueryMemo(() => engine.price(
    { templateId: id, tenantId, tier: req.tier, isEurPassport: req.basis === 'eu', travelDate: req.from, requestedPax: req.pax, marginPercent: 0 },
    { traceSources: true },
  ))
  if (!result.success || !result.lineSources || !result.groupHoles) throw new Error('the pricing engine gave no lines')
  // The engine falls back to EUR when it cannot read the company's currency.
  if (result.currency !== runCurrency) throw new Error(`the pricing engine ran in ${result.currency}, not ${runCurrency}`)

  const FX_COLUMNS = 'tenant_id, base_currency, target_currency, rate, is_active, source, api_fetched_at, set_at, last_updated_at'

  const ids = new Map<LineSource['table'], Set<string>>()
  for (const s of result.lineSources.values()) ids.set(s.table, (ids.get(s.table) ?? new Set()).add(s.id))
  const rows = new Map<string, Row>()
  const [ownFx, sharedFx, fixed, bands] = await Promise.all([
    read('exchange_rates', db.from('exchange_rates').select(FX_COLUMNS).eq('is_active', true).eq('tenant_id', tenantId)),
    read('exchange_rates', db.from('exchange_rates').select(FX_COLUMNS).eq('is_active', true).is('tenant_id', null)),
    read('fixed_daily_costs', db.from('fixed_daily_costs').select('id, tenant_id, cost_type, cost_per_person_per_day, rate_currency, created_at, updated_at').eq('is_active', true).eq('tenant_id', tenantId)),
    vehicleBandsForTenant(db as never, tenantId),
    ...[...ids].map(async ([table, set]) => {
      for (const r of await read(table, db.from(table).select(`id, rate_currency, created_at, updated_at, ${COLUMNS[table]}`).eq('tenant_id', tenantId).in('id', [...set]))) rows.set(`${table}:${r.id}`, r)
    }),
  ] as const)
  // The engine's own mark: a jeep costs its price per car it takes.
  for (const [key, r] of rows) {
    if (key.startsWith('transportation_rates:') && onRequestIn(bands, r.vehicle_type)) r.on_request = true
  }

  const supplierIds = [...new Set([...rows.values()].map(r => text(r.supplier_id)).filter((v): v is string => !!v))]
  const suppliers = new Map<string, string>()
  if (supplierIds.length) {
    for (const r of await read('suppliers', db.from('suppliers').select('id, company_name, name').eq('tenant_id', tenantId).in('id', supplierIds))) {
      const name = text(r.company_name) ?? text(r.name)
      if (name) suppliers.set(String(r.id), name)
    }
  }

  const built = buildLines({
    req, company: company.company_name, runCurrency, result, rows, suppliers, bands,
    water: pickWaterRow(fixed, tenantId),
    fxRates: ratesForTenant([...ownFx, ...sharedFx] as unknown as FxRow[], tenantId),
  })
  return {
    status: 200,
    recordIds: [id],
    body: {
      data: {
        contract_version: CONTRACT_VERSION,
        generated_at: new Date().toISOString(),
        company: { id: tenantId, name: company.company_name },
        tour: { id, name: tour.template_name, updated_at: tour.updated_at ? new Date(tour.updated_at).toISOString() : null },
        request: req,
        complete: built.complete,
        holes: built.holes,
        margin_applied: false,
        season_premium_applied: false,
        lines: built.lines,
      },
    },
  }
}
