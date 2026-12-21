// ============================================
// A draft client quote for an enquiry (/api/v1)
// ============================================
// docs/plans/ENQUIRY-AGENT.md, stage B. The agent says which saved tour, the
// day and how many adults; the customer is the enquiry's own. The price comes
// from the app's engine with the company's rates and markup, and must be
// complete: an agent has no way to finish a price by hand. Saved as a trip
// with its day and priced lines, and a DRAFT quote on it, in one transaction.
// A person checks it and approves sending it.
//
// Day tours without children only (owner, 2026-12-17: saved tours). A longer
// tour has hotels to choose, and children need the Quote Builder's prices.

import type { PoolClient } from 'pg'
import type { AgentContext, HandlerResult } from './db'
import { fail } from './http'
import { priceTour, type PriceCalculationResult } from './quotes'
import { ownEnquiry } from './enquiry'
import { adminDb } from '@/lib/supabase-server'
import { applySale } from '@/lib/promotions/server'
import { defaultCostMode } from '@/lib/itineraries/default-cost-mode'
import { gridDayFlags } from '@/lib/itineraries/grid-day-flags'
import { recordSupplierCurrency } from '@/lib/pricing/line-supplier-currency'
import { markupFor, markupTypeOfService, type MarkupRules } from '@/lib/pricing/markup'
import { ratePin } from '@/lib/pricing/rate-pin'
import { stageOf } from '@/lib/sales/stage'
import type { Json } from '@/types/database.types'

type Body = Record<string, unknown>

export const ENQUIRY_QUOTE_FIELDS = ['variation_id', 'travel_date', 'num_pax', 'language', 'is_eur_passport'] as const
export const QUOTE_VALID_DAYS = 30

/** The engine's kinds of line → the Quote Builder's rows, and how a trip stores them. */
const ROWS: Record<string, { slot: string; type: string }> = {
  transportation: { slot: 'route', type: 'transportation' },
  guide: { slot: 'guide', type: 'guide' },
  tips: { slot: 'tipping', type: 'tip' },
  entrance: { slot: 'entrance_fees', type: 'entrance_fee' },
  meal: { slot: 'meals', type: 'meal' },
  water: { slot: 'water', type: 'other' },
  activity: { slot: 'experiences', type: 'other' },
}

/**
 * The priced lines as the trip keeps them, so the Quote Builder opens them in
 * their own rows. A free sight has no cost: it is named in the day, and is no
 * line (a line at 0 reads as a missing price).
 */
export function tripLines(p: Pick<PriceCalculationResult, 'services' | 'num_pax'>, rules: MarkupRules | null): Array<Record<string, unknown>> {
  return p.services.filter(s => Number(s.line_total) > 0).map(s => {
    const row = ROWS[s.service_category] ?? { slot: s.quantity === p.num_pax && p.num_pax > 1 ? 'other_pp' : 'other_group', type: 'other' }
    const pin = row.slot === 'entrance_fees' ? ratePin(row.slot, s.service_id.replace(/^entrance-/, '')) : {}
    return {
      service_type: row.type, service_name: s.service_name, description: `[pricing-grid:${row.slot}] ${s.service_name}`,
      quantity: s.quantity, unit_cost: s.unit_cost, total_cost: s.line_total, is_included: true,
      ...(rules ? { markup_percent: markupFor(markupTypeOfService(s.service_category), rules.general, rules.byType) } : {}),
      ...pin,
    }
  })
}

interface Tour { id: string; template_name: string | null; duration_days: number | null; itinerary: unknown; cities_covered: string[] | null; tier: string | null; min_pax: number | null; max_pax: number | null; template_active: boolean | null }

/** POST /api/v1/tasks/<id>/enquiry/quote */
export async function quoteEnquiry(tx: PoolClient, ctx: AgentContext, taskId: string, body: Body, now = new Date()): Promise<HandlerResult> {
  const extra = Object.keys(body).filter(k => !(ENQUIRY_QUOTE_FIELDS as readonly string[]).includes(k))
  if (extra.length) return fail(400, 'unknown_field', `Not something an agent can set here: ${extra.slice(0, 5).join(', ')}. The customer is the enquiry's, the price the company's.`)

  const own = await ownEnquiry(tx, ctx, taskId, now)
  if (!own.ok) return own.result
  const e = own.enquiry
  if (!e || e.talk.blocked || !['new', 'in_conversation', 'plan_sent', 'quoted'].includes(stageOf(e.facts, now.toISOString().slice(0, 10)))) {
    return fail(409, 'closed', 'This request was booked or closed. Write nothing.')
  }
  const f = e.facts
  // One price at a time: a second quote beside an open one is a person's choice.
  // Two runs at once wait for each other here, then the second finds the quote.
  await tx.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [`enquiry-quote:${f.client_id}`])
  const { rows: open } = await tx.query<{ quote_number: string; status: string }>(
    `select quote_number, status from public.b2c_quotes
      where tenant_id = $1 and client_id = $2 and status in ('draft', 'sent', 'viewed', 'accepted') and created_at >= $3 limit 1`,
    [ctx.tenantId, f.client_id, f.opened_at])
  if (open[0] || f.quotes.length || f.manual_quoted_at) {
    return fail(409, 'already_quoted', `This request already has a quote${open[0] ? ` (${open[0].quote_number}, ${open[0].status})` : ''}. A new price is a person's decision.`)
  }
  if ((f.enquiry?.children ?? 0) > 0) return fail(409, 'children', 'Children travel too, and their prices are made in the Quote Builder. Leave the quote to a person.')

  const tour = (await tx.query<Tour>(
    `select t.id, t.template_name, t.duration_days, t.itinerary, t.cities_covered, v.tier, v.min_pax, v.max_pax, t.is_active as template_active
       from public.tour_variations v join public.tour_templates t on t.id = v.template_id and t.tenant_id = v.tenant_id
      where v.id::text = $1 and v.tenant_id = $2`, [String(body.variation_id ?? ''), ctx.tenantId])).rows[0]
  if (!tour) return fail(404, 'not_found', 'No such tour variation in this company.')
  if (tour.template_active === false) return fail(409, 'inactive', 'This tour is switched off.')
  if (tour.duration_days !== 1) return fail(409, 'not_a_day_tour', 'Only day tours are quoted here. A longer trip has hotels to choose: leave it to a person.')
  const pax = Number(body.num_pax)
  if ((tour.min_pax && pax < tour.min_pax) || (tour.max_pax && pax > tour.max_pax)) {
    return fail(409, 'group_size', `This variation is for ${tour.min_pax ?? 1} to ${tour.max_pax ?? 'any number of'} people.`)
  }

  const ask = { variation_id: body.variation_id, travel_date: body.travel_date, num_pax: body.num_pax, language: body.language }
  const priced = await priceTour(tx, ctx, { ...ask, is_eur_passport: body.is_eur_passport ?? true }, false, now)
  if (!priced.ok) return priced.result
  const p = priced.price
  if (p.complete === false) {
    return { status: 422, body: { error: { code: 'incomplete', message: 'Some services have no rate for that day and group, so there is no quote. Leave it to a person.', holes: (p.holes ?? []).map(h => h.message) } } }
  }
  // Nobody said which passport: it only matters when it changes the price.
  if (body.is_eur_passport === undefined || body.is_eur_passport === null) {
    const other = await priceTour(tx, ctx, { ...ask, is_eur_passport: false }, false, now)
    if (!other.ok || other.price.complete === false || other.price.selling_price !== p.selling_price) {
      return fail(409, 'passport', 'The price depends on the passport. Ask for their nationality, then send is_eur_passport.')
    }
  }

  const client = (await tx.query<{ full_name: string | null; email: string | null; phone: string | null; whatsapp: string | null; nationality: string | null }>(
    'select full_name, email, phone, whatsapp, nationality from public.clients where id = $1 and tenant_id = $2', [f.client_id, ctx.tenantId])).rows[0]
  if (!client) return fail(404, 'not_found', 'No such client in this company.')

  const db = adminDb()
  const premium = Number(p.season_premium) || 0
  /** The trip keeps the price without the season's premium, as the Quote Builder saves it. */
  const regular = Math.round((p.selling_price - premium) * 100) / 100
  const limit = new Date(now.getTime() + QUOTE_VALID_DAYS * 864e5).toISOString().slice(0, 10)
  const { fields: onSale } = await applySale(db as never, ctx.tenantId, { tourId: tour.id, departure: p.travel_date }, {
    selling_price: p.selling_price, price_per_person: p.price_per_person, child_prices: null, num_travelers: p.num_pax, currency: p.currency,
    total_cost: p.total_cost, season_percent: Number(p.season_percent) || 0, valid_until: limit < p.travel_date ? limit : p.travel_date,
  })

  const insert = async (table: string, row: Record<string, unknown>, out: string) => {
    const cols = Object.keys(row)
    const values = cols.map(c => (row[c] !== null && typeof row[c] === 'object' ? JSON.stringify(row[c]) : row[c]))
    return (await tx.query(`insert into public.${table} (${cols.map(c => `"${c}"`).join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')}) returning ${out}`, values)).rows[0]
  }

  const rules = (p.markup_rules ?? null) as MarkupRules | null
  const name = tour.template_name || priced.tripName || 'Day tour'
  const tier = tour.tier || 'standard'
  const trip = await insert('itineraries', {
    tenant_id: ctx.tenantId, itinerary_code: `ITN-S-${now.getUTCFullYear()}-${Math.floor(Math.random() * 900000) + 100000}`,
    client_id: f.client_id, client_name: client.full_name, client_email: client.email, client_phone: client.phone ?? client.whatsapp, nationality: client.nationality,
    trip_name: name, start_date: p.travel_date, end_date: p.travel_date, total_days: 1, num_adults: p.num_pax, num_children: 0,
    tier, package_type: 'day-trips', tour_template_id: tour.id, source: 'template', status: 'draft', is_euro_passport: p.is_eur_passport,
    ...(typeof body.language === 'string' && body.language.trim() ? { language: body.language.trim() } : {}),
    cost_mode: await defaultCostMode(db as never, ctx.tenantId),
    total_cost: regular, selling_price: regular, margin_percent: p.margin_percent, markup_rules: rules,
    profit: Math.round((regular - p.total_cost) * 100) / 100, currency: p.currency,
    notes: `Made by ${ctx.agentName} (AI agent) for an enquiry.`,
  }, 'id') as { id: string }

  const lines = tripLines(p, rules)
  await recordSupplierCurrency(db as never, ctx.tenantId, p.currency, lines)
  const day = (Array.isArray(tour.itinerary) ? tour.itinerary[0] : null) as { title?: string; description?: string; city?: string; attractions?: unknown } | null
  const names = (slot: string) => lines.filter(l => String(l.description).startsWith(`[pricing-grid:${slot}]`)).map(l => String(l.service_name))
  await tx.query('select * from public.save_pricing_grid_days($1, $2)', [trip.id, JSON.stringify([{
    day_number: 1, date: p.travel_date, title: day?.title || name, description: day?.description || '', city: day?.city || tour.cities_covered?.[0] || '',
    overnight_city: null, attractions: Array.isArray(day?.attractions) ? day.attractions.filter(a => typeof a === 'string') : [],
    ...gridDayFlags(names), services: lines,
  }])])

  const number = (await tx.query<{ n: string | null }>('select public.generate_b2c_quote_number() as n')).rows[0]?.n
  const quote = await insert('b2c_quotes', {
    tenant_id: ctx.tenantId, itinerary_id: trip.id, client_id: f.client_id, quote_number: number || `B2C-${now.getTime()}`, status: 'draft',
    num_travelers: p.num_pax, tier, currency: p.currency, total_cost: p.total_cost, margin_percent: p.margin_percent,
    season_name: p.season_name ?? null, season_percent: Number(p.season_percent) || 0, season_premium: premium,
    selling_price: onSale.selling_price, price_per_person: onSale.price_per_person, valid_until: onSale.valid_until, sale: onSale.sale as unknown as Json,
    internal_notes: [`Drafted by ${ctx.agentName} (AI agent) from the customer's request.`, ...(p.warnings ?? [])].join('\n'),
    created_by: ctx.agentId, agent_id: ctx.agentId, agent_name: ctx.agentName,
  }, 'id, quote_number, status, selling_price, price_per_person, currency, valid_until') as { id: string }

  return {
    status: 201,
    recordIds: [quote.id, trip.id, f.client_id],
    body: { data: { ...quote, quote_type: 'b2c', itinerary_id: trip.id, trip_name: name, travel_date: p.travel_date, num_pax: p.num_pax, on_sale: onSale.sale ? true : false, warnings: p.warnings ?? [] } },
  }
}
