// ============================================
// /api/v1/quotes — an agent prices a tour and saves a draft quote
// ============================================
// Permission quotes:create. The price comes from the app's own pricing engine
// (priceVariation, the B2B Calculator's), run for the token's own company,
// with the company's own rates and margin. The agent picks the tour, the
// group, the date and the options; it never picks the margin or a price.
//
//   POST /api/v1/quotes/price  — what it would cost the customer. Saves nothing.
//   POST /api/v1/quotes        — the same, saved as a DRAFT B2B quote marked
//                                with the agent. A person checks it and sends
//                                it; an agent never sends (D6).
//
// The engine reads rates with its own server client, filtered by the
// company the token belongs to (verified by withAgent) — the one place an
// agent call uses it, because rate tables are not readable to members row by
// row. Everything the agent names (tour, partner, client) is checked against
// the company through the agent's own transaction first, and the quote is
// written there, under row-level security.
//
// Costs and margins are left out of every answer unless the token also has
// rates:cost:read.

import { passportBasis, unknownNationalityNote } from '@/lib/passport-basis'
import type { PoolClient } from 'pg'
import type { AgentContext, HandlerResult } from './db'
import { fail } from './http'
import { quoteTripName } from '@/lib/quotes/trip-name'
import { isUuid } from './queries'
import { priceVariation, type PriceCalculationResult } from '@/lib/b2b/price-variation'
import { resolveMarkup } from '@/lib/pricing/resolve-margin'
import type { MarkupByType } from '@/lib/pricing/markup'
import { isBookableLine } from '@/lib/pricing/breakdown-order'
import { calculatorPricingTable, rateSheetFromPaxTable } from '@/lib/quotes/calculator-pricing-table'

export type { PriceCalculationResult }

type Body = Record<string, unknown>

/** What a price request may say. */
export const PRICE_FIELDS = [
  'variation_id', 'num_pax', 'travel_date', 'is_eur_passport', 'partner_id', 'language', 'tour_leader_included',
  'guide_grade', 'guide_mode', 'selected_optional_ids', 'include_rate_sheet',
] as const
/** And what saving it may add. */
export const SAVE_FIELDS = [
  ...PRICE_FIELDS, 'client_id', 'client_name', 'client_email', 'client_phone', 'client_nationality', 'notes',
  'valid_days', 'allow_incomplete',
] as const

export const MAX_PAX = 100
const GUIDE_GRADES = ['egyptologist', 'senior'] as const
const GUIDE_MODES = ['spot', 'throughout'] as const

export interface QuoteRequest {
  variationId: string
  numPax: number
  travelDate: string
  /** null = not said: from the nationality, else the dearer of the two. */
  isEurPassport: boolean | null
  partnerId: string | null
  language: string | null
  tourLeader: boolean
  guideGrade: string | null
  guideMode: string | null
  optionalIds: string[] | null
  rateSheet: boolean
  // saving only
  clientId: string | null
  client: { name: string | null; email: string | null; phone: string | null; nationality: string | null }
  notes: string | null
  validDays: number
  allowIncomplete: boolean
}

function text(v: unknown, max: number, name: string): { ok: true; value: string | null } | { ok: false; error: string } {
  if (v === undefined || v === null) return { ok: true, value: null }
  if (typeof v !== 'string' || v.length > max) return { ok: false, error: `${name} is text, up to ${max} characters.` }
  return { ok: true, value: v.trim() || null }
}

function bool(v: unknown, name: string, dflt: boolean): { ok: true; value: boolean } | { ok: false; error: string } {
  if (v === undefined || v === null) return { ok: true, value: dflt }
  if (typeof v !== 'boolean') return { ok: false, error: `${name} is true or false.` }
  return { ok: true, value: v }
}

/** Today in UTC, YYYY-MM-DD. */
function today(now: Date): string {
  return now.toISOString().slice(0, 10)
}

/** Check a price (or save) request. Nothing is looked up here. */
export function parseQuoteRequest(body: Body, saving: boolean, now = new Date()): { ok: true; req: QuoteRequest } | { ok: false; error: string; code?: string } {
  const allowed: readonly string[] = saving ? SAVE_FIELDS : PRICE_FIELDS
  const extra = Object.keys(body).filter(k => !allowed.includes(k))
  if (extra.length) return { ok: false, code: 'unknown_field', error: `Not something an agent can set here: ${extra.slice(0, 5).join(', ')}. The margin and the price are the company's.` }

  if (!isUuid(body.variation_id)) return { ok: false, error: 'variation_id is required: a tour variation id from GET /api/v1/rates/tours (variations[].id).' }
  const numPax = body.num_pax
  if (typeof numPax !== 'number' || !Number.isInteger(numPax) || numPax < 1 || numPax > MAX_PAX) return { ok: false, error: `num_pax is a whole number from 1 to ${MAX_PAX}.` }
  const date = body.travel_date
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) {
    return { ok: false, error: 'travel_date is a date, YYYY-MM-DD.' }
  }
  if (date < today(now)) return { ok: false, error: 'travel_date is in the past.' }

  const eur = bool(body.is_eur_passport, 'is_eur_passport', false); if (!eur.ok) return eur
  const leader = bool(body.tour_leader_included, 'tour_leader_included', false); if (!leader.ok) return leader
  const sheet = bool(body.include_rate_sheet, 'include_rate_sheet', false); if (!sheet.ok) return sheet
  const incomplete = bool(body.allow_incomplete, 'allow_incomplete', false); if (!incomplete.ok) return incomplete

  if (body.partner_id !== undefined && body.partner_id !== null && !isUuid(body.partner_id)) return { ok: false, error: 'partner_id is a partner id (UUID).' }
  if (body.client_id !== undefined && body.client_id !== null && !isUuid(body.client_id)) return { ok: false, error: 'client_id is a client id (UUID).' }

  const language = text(body.language, 40, 'language'); if (!language.ok) return language
  if (body.guide_grade !== undefined && body.guide_grade !== null && !GUIDE_GRADES.includes(body.guide_grade as never)) return { ok: false, error: `guide_grade is ${GUIDE_GRADES.join(' or ')} (leave it out for your usual guide).` }
  if (body.guide_mode !== undefined && body.guide_mode !== null && !GUIDE_MODES.includes(body.guide_mode as never)) return { ok: false, error: `guide_mode is ${GUIDE_MODES.join(' or ')}.` }

  let optionalIds: string[] | null = null
  if (body.selected_optional_ids !== undefined && body.selected_optional_ids !== null) {
    const ids = body.selected_optional_ids
    if (!Array.isArray(ids) || ids.length > 50 || !ids.every(isUuid)) return { ok: false, error: 'selected_optional_ids is a list of up to 50 optional service ids (optional_services[].service_id from a price).' }
    optionalIds = Array.from(new Set(ids as string[]))
  }

  const name = text(body.client_name, 200, 'client_name'); if (!name.ok) return name
  const email = text(body.client_email, 254, 'client_email'); if (!email.ok) return email
  const phone = text(body.client_phone, 50, 'client_phone'); if (!phone.ok) return phone
  const nationality = text(body.client_nationality, 100, 'client_nationality'); if (!nationality.ok) return nationality
  const notes = text(body.notes, 5000, 'notes'); if (!notes.ok) return notes

  let validDays = 30
  if (body.valid_days !== undefined && body.valid_days !== null) {
    const v = body.valid_days
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 365) return { ok: false, error: 'valid_days is a whole number from 1 to 365.' }
    validDays = v
  }

  return {
    ok: true,
    req: {
      variationId: body.variation_id as string, numPax, travelDate: date, isEurPassport: typeof body.is_eur_passport === 'boolean' ? eur.value : null,
      partnerId: (body.partner_id as string | undefined) ?? null, language: language.value, tourLeader: leader.value,
      guideGrade: (body.guide_grade as string | undefined) ?? null,
      guideMode: (body.guide_mode as string | undefined) ?? null,
      optionalIds, rateSheet: sheet.value,
      clientId: (body.client_id as string | undefined) ?? null,
      client: { name: name.value, email: email.value, phone: phone.value, nationality: nationality.value },
      notes: notes.value, validDays, allowIncomplete: incomplete.value,
    },
  }
}

/** The engine's request, with the company's margin (a partner's own margin, if any, wins inside the engine). */
export function engineBody(r: QuoteRequest, marginPercent: number, markupByType: MarkupByType | null = null): Record<string, unknown> {
  const b: Record<string, unknown> = {
    variation_id: r.variationId, num_pax: r.numPax, travel_date: r.travelDate, is_eur_passport: r.isEurPassport ?? false,
    margin_percent: marginPercent, partner_id: r.partnerId, tour_leader_included: r.tourLeader,
  }
  if (markupByType) b.markup_by_type = markupByType
  if (r.language) b.language = r.language
  if (r.guideGrade) b.guide_grade = r.guideGrade
  if (r.guideMode) b.guide_mode = r.guideMode
  if (r.optionalIds) b.selected_optional_ids = r.optionalIds
  return b
}

/** What an agent sees of a price: selling prices, and costs only with rates:cost:read. */
export function priceView(p: PriceCalculationResult, opts: { costs: boolean; rateSheet: boolean; tripName: string | null }) {
  const out: Record<string, unknown> = {
    variation_id: p.variation_id,
    trip_name: opts.tripName,
    num_pax: p.num_pax,
    travel_date: p.travel_date,
    is_eur_passport: p.is_eur_passport,
    tour_leader_included: p.tour_leader_included,
    currency: p.currency,
    selling_price: p.selling_price,
    price_per_person: p.price_per_person,
    season: p.season,
    season_name: p.season_name ?? null,
    complete: p.complete,
    holes: (p.holes ?? []).map(h => h.message),
    warnings: p.warnings ?? [],
    services: (p.services ?? []).map(s => ({
      day_number: s.day_number,
      service_name: s.service_name,
      service_category: s.service_category,
      quantity: s.quantity,
      ...(s.unpriced ? { unpriced: true } : {}),
      ...(s.included ? { included: true } : {}),
      ...(opts.costs ? { unit_cost: s.unit_cost, line_total: s.line_total, rate_source: s.rate_source } : {}),
    })),
    optional_services: (p.optional_services ?? []).map(s => ({
      service_id: s.service_id,
      day_number: s.day_number,
      service_name: s.service_name,
      service_category: s.service_category,
      is_selected: s.is_selected === true,
      selling_price: s.selling_price ?? null,
      ...(opts.costs ? { line_total: s.line_total } : {}),
    })),
  }
  if (opts.rateSheet) out.rate_sheet = rateSheetFromPaxTable(p.pax_pricing_table, p.tour_leader_included)
  if (opts.costs) {
    Object.assign(out, {
      total_cost: p.total_cost, margin_percent: p.margin_percent, margin_amount: p.margin_amount,
      season_percent: p.season_percent ?? 0, season_premium: p.season_premium ?? 0,
      single_supplement: p.single_supplement, tour_leader_cost: p.tour_leader_cost,
    })
  }
  return out
}

/** Swappable in tests. */
export const engine = { price: priceVariation }

type Priced = { ok: true; price: PriceCalculationResult; tripName: string | null; req: QuoteRequest } | { ok: false; result: HandlerResult }

/** Check what the agent named against its company, then price it. */
export async function priceTour(tx: PoolClient, ctx: AgentContext, body: Body, saving: boolean, now = new Date()): Promise<Priced> {
  const parsed = parseQuoteRequest(body, saving, now)
  if (!parsed.ok) return { ok: false, result: fail(400, parsed.code ?? 'invalid', parsed.error) }
  const r = parsed.req

  const tour = (await tx.query<{ variation_name: string | null; template_name: string | null; is_active: boolean | null }>(
    `select v.variation_name, t.template_name, v.is_active
       from public.tour_variations v join public.tour_templates t on t.id = v.template_id and t.tenant_id = v.tenant_id
      where v.id = $1 and v.tenant_id = $2`, [r.variationId, ctx.tenantId])).rows[0]
  if (!tour) return { ok: false, result: fail(404, 'not_found', 'No such tour variation in this company.') }
  if (tour.is_active === false) return { ok: false, result: fail(409, 'inactive', 'This tour variation is switched off.') }

  if (r.partnerId) {
    const { rows } = await tx.query('select 1 from public.b2b_partners where id = $1 and tenant_id = $2', [r.partnerId, ctx.tenantId])
    if (!rows[0]) return { ok: false, result: fail(404, 'not_found', 'No such partner in this company.') }
  }

  const company = (await tx.query<{ default_margin_percent: string | number | null; markup_by_type: unknown }>(
    'select default_margin_percent, markup_by_type from public.tenants where id = $1', [ctx.tenantId])).rows[0]
  const markup = resolveMarkup({ tenantDefault: company?.default_margin_percent ?? null, tenantByType: company?.markup_by_type })

  const priceAs = (eu: boolean) => engine.price(ctx.tenantId, engineBody({ ...r, isEurPassport: eu }, markup.marginPercent, markup.byType))

  let eu = r.isEurPassport
  if (eu === null) {
    const nationality = r.client.nationality ?? (r.clientId
      ? (await tx.query<{ nationality: string | null }>('select nationality from public.clients where id = $1 and tenant_id = $2', [r.clientId, ctx.tenantId])).rows[0]?.nationality
      : null)
    const basis = passportBasis(nationality)
    eu = basis && basis === 'eu'
  }
  let out = await priceAs(eu ?? false)
  let p = out.body.data
  // Nobody said which passport, and it changes the price: the dearer one, and
  // the quote says so. An incomplete price is not compared: it stays incomplete.
  if (eu === null && out.status === 200 && p && p.complete !== false && p.selling_price > 0) {
    const other = await priceAs(true)
    const q = other.body.data
    if (other.status === 200 && q && q.selling_price !== p.selling_price) {
      const euDearer = q.complete !== false && q.selling_price > p.selling_price
      if (euDearer) { out = other; p = q }
      p = { ...p, warnings: [...(p.warnings ?? []), unknownNationalityNote(euDearer ? 'eu' : 'non_eu')] }
    }
  }
  if (out.status >= 500) throw new Error(`pricing engine: ${out.body.error ?? out.status}`)
  if (out.status !== 200 || !p) return { ok: false, result: fail(422, 'not_priced', String(out.body.error ?? 'The price could not be calculated.')) }
  if (!(p.total_cost > 0) || !(p.selling_price > 0)) {
    return { ok: false, result: fail(422, 'not_priced', 'This tour has no rates to price it from for that date and group.') }
  }
  const tripName = quoteTripName(tour.template_name, tour.variation_name)
  return { ok: true, price: p, tripName, req: r }
}

/** POST /api/v1/quotes/price — the price, saving nothing. */
export async function priceQuote(tx: PoolClient, ctx: AgentContext, body: Body): Promise<HandlerResult> {
  const priced = await priceTour(tx, ctx, body, false)
  if (!priced.ok) return priced.result
  const costs = ctx.scopes.includes('rates:cost:read')
  return { status: 200, body: { data: priceView(priced.price, { costs, rateSheet: priced.req.rateSheet, tripName: priced.tripName }) } }
}

const QUOTE_OUT = 'id, quote_number, status, source, agent_name, valid_until, created_at'

/** POST /api/v1/quotes — priced as above, saved as a draft B2B quote marked with the agent. */
export async function createQuote(tx: PoolClient, ctx: AgentContext, body: Body, now = new Date()): Promise<HandlerResult> {
  const priced = await priceTour(tx, ctx, body, true, now)
  if (!priced.ok) return priced.result
  const { price: p, req: r, tripName } = priced

  // A price with holes (a service with no rate, counted at 0) is not a
  // quote to send. Saved only when the agent says so, as the calculator asks.
  if (p.complete === false && !r.allowIncomplete) {
    return {
      status: 422,
      body: { error: { code: 'incomplete', message: `${(p.holes ?? []).length || 'Some'} service(s) have no rate, so this price is incomplete. Send allow_incomplete: true to save it anyway, for a person to finish.`, holes: (p.holes ?? []).map(h => h.message) } },
    }
  }

  let client = r.client
  if (r.clientId) {
    const c = (await tx.query<{ full_name: string | null; email: string | null; phone: string | null; whatsapp: string | null; nationality: string | null }>(
      'select full_name, email, phone, whatsapp, nationality from public.clients where id = $1 and tenant_id = $2', [r.clientId, ctx.tenantId])).rows[0]
    if (!c) return fail(404, 'not_found', 'No such client in this company.')
    client = {
      name: client.name ?? c.full_name, email: client.email ?? c.email,
      phone: client.phone ?? c.phone ?? c.whatsapp, nationality: client.nationality ?? c.nationality,
    }
  }

  const pricingTable = calculatorPricingTable(
    { pax: p.num_pax, sellingPrice: p.selling_price, pricePerPerson: p.price_per_person },
    r.rateSheet ? rateSheetFromPaxTable(p.pax_pricing_table, p.tour_leader_included) : undefined,
  )
  if (!pricingTable) return fail(422, 'not_priced', 'The price has no per-person figure to save.')

  const validUntil = new Date(now)
  validUntil.setUTCDate(validUntil.getUTCDate() + r.validDays)
  const number = (await tx.query<{ n: string | null }>('select public.generate_b2b_quote_number() as n')).rows[0]?.n

  const row: Record<string, unknown> = {
    tenant_id: ctx.tenantId,
    quote_number: number || `B2B-${now.getTime()}`,
    status: 'draft',
    source: 'agent',
    variation_id: r.variationId,
    partner_id: r.partnerId,
    trip_name: tripName,
    client_name: client.name,
    client_email: client.email,
    client_phone: client.phone,
    client_nationality: client.nationality,
    travel_date: p.travel_date,
    num_adults: p.num_pax,
    num_children: 0,
    services_snapshot: JSON.stringify([
      ...p.services.filter(isBookableLine),
      ...(p.optional_services ?? []).filter(s => s.is_selected),
    ]),
    total_cost: p.total_cost,
    margin_percent: p.margin_percent,
    markup_rules: p.markup_rules ? JSON.stringify(p.markup_rules) : null,
    margin_amount: p.margin_amount,
    selling_price: p.selling_price,
    price_per_person: p.price_per_person,
    currency: p.currency,
    tour_leader_included: p.tour_leader_included,
    tour_leader_cost: p.tour_leader_cost || null,
    single_supplement: Number(p.single_supplement) || 0,
    pricing_table: JSON.stringify(pricingTable),
    // Only non-default values (mig 326): NULL = the agency's first grade / spot.
    guide_grade: r.guideGrade,
    guide_mode: r.guideMode === 'spot' ? null : r.guideMode,
    is_eur_passport: p.is_eur_passport,
    season: p.season,
    valid_until: validUntil.toISOString().slice(0, 10),
    notes: r.notes,
    created_by: ctx.agentId,
    agent_id: ctx.agentId,
    agent_name: ctx.agentName,
  }
  const cols = Object.keys(row)
  const { rows } = await tx.query(
    `insert into public.b2b_quotes (${cols.map(c => `"${c}"`).join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')}) returning ${QUOTE_OUT}`,
    cols.map(c => row[c]),
  )
  const saved = rows[0]
  const costs = ctx.scopes.includes('rates:cost:read')
  return {
    status: 201,
    body: { data: { ...saved, quote_type: 'b2b', ...priceView(p, { costs, rateSheet: r.rateSheet, tripName }) } },
    recordIds: [saved.id],
  }
}
