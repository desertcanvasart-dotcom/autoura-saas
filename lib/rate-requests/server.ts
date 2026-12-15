// ============================================
// RATE REQUESTS — reading the itinerary, the rates and the company
// ============================================
// Server only. Everything a request says is rebuilt here from the records —
// the stay from the itinerary, the recipient from the rate's own address —
// never taken from the browser beyond the editable details.

import type { SupabaseClient } from '@supabase/supabase-js'
import { taskCategoryOf, isSleeperTrain, NOT_PRICED } from '@/lib/tasks/itinerary-tasks'
import {
  DEFAULT_TEMPLATES, TEMPLATE_SUBCATEGORY, MAX_ALTERNATIVES, groupStays, nameParts, stayDetails,
  type EmailTemplate, type RateRequestKind, type RateRow, type RateTarget, type Sender, type Stay, type StayLine,
} from './core'

type Db = SupabaseClient

const clean = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)

export interface TripForRates {
  id: string
  itinerary_code: string | null
  start_date: string | null
  guests: number | null
}

/** The itinerary's hotel and cruise stays, with the supplier asked for each. */
export async function loadRateRows(db: Db, tenantId: string, itineraryId: string): Promise<{ trip: TripForRates; rows: RateRow[] } | null> {
  const { data: it } = await db.from('itineraries')
    .select('id, itinerary_code, start_date, num_adults, num_children, num_infants')
    .eq('id', itineraryId).eq('tenant_id', tenantId).maybeSingle()
  if (!it) return null
  const guests = (Number(it.num_adults) || 0) + (Number(it.num_children) || 0) || null
  const trip: TripForRates = { id: it.id as string, itinerary_code: it.itinerary_code as string | null, start_date: it.start_date as string | null, guests }

  const { data: days } = await db.from('itinerary_days')
    .select('id, day_number, date, city, overnight_city')
    .eq('itinerary_id', itineraryId).order('day_number')
  const dayById = new Map((days ?? []).map(d => [d.id as string, d]))
  if (!dayById.size) return { trip, rows: [] }

  const { data: services } = await db.from('itinerary_services')
    .select('itinerary_day_id, day_id, service_type, service_name, description, quantity, notes, supplier_name, supplier_id, rate_table, rate_id')
    .in('itinerary_day_id', [...dayById.keys()])

  const lines: StayLine[] = []
  for (const s of services ?? []) {
    const day = dayById.get((s.itinerary_day_id ?? s.day_id) as string)
    if (!day || !s.service_name) continue
    const forTask = {
      day_number: day.day_number as number, date: day.date as string | null, city: day.city as string | null,
      overnight_city: day.overnight_city as string | null, service_type: s.service_type as string | null,
      service_name: s.service_name as string, description: s.description as string | null,
      quantity: s.quantity as number | null, supplier_name: s.supplier_name as string | null, notes: s.notes as string | null,
    }
    if (taskCategoryOf(forTask) !== 'accommodation' || isSleeperTrain(forTask)) continue
    if (String(s.service_name).includes(NOT_PRICED)) continue
    lines.push({
      day_number: forTask.day_number, date: forTask.date, city: forTask.overnight_city || forTask.city,
      service_name: forTask.service_name, rate_table: s.rate_table as string | null, rate_id: s.rate_id as string | null,
      supplier_id: s.supplier_id as string | null, quantity: forTask.quantity,
    })
  }

  const stays = groupStays(lines)
  const hotelIds = stays.filter(s => s.rate_table === 'accommodation_rates' && s.rate_id).map(s => s.rate_id!)
  const cruiseIds = stays.filter(s => s.rate_table === 'nile_cruises' && s.rate_id).map(s => s.rate_id!)
  const [hotels, cruises] = await Promise.all([
    hotelIds.length ? hotelTargets(db, tenantId, { ids: hotelIds }) : Promise.resolve([]),
    cruiseIds.length ? cruiseTargets(db, tenantId, { ids: cruiseIds }) : Promise.resolve([]),
  ])
  const byId = new Map([...hotels, ...cruises].map(t => [t.target.rate_id, t]))

  const rows: RateRow[] = stays.map(stay => {
    const found = stay.rate_id ? byId.get(stay.rate_id) ?? null : null
    const fromName = nameParts(stay.label)
    return {
      key: stay.key,
      kind: stay.kind,
      label: stay.label,
      city: stay.city ?? found?.city ?? null,
      rate_table: stay.rate_table,
      rate_id: stay.rate_id,
      tier: found?.tier ?? null,
      details: stayDetails(stay, guests, {
        room_type: fromName.room_type ?? found?.target.room_type ?? null,
        board: fromName.board ?? found?.target.board ?? null,
        nights: found?.nights ?? null,
      }),
      target: found?.target ?? null,
    }
  })
  return { trip, rows }
}

interface FoundTarget { target: RateTarget; city: string | null; tier: string | null; nights: number | null }

/** Hotels from the rates, with the address on file: the rate's reservations or contact email, then its supplier's. */
async function hotelTargets(db: Db, tenantId: string, where: { ids?: string[]; city?: string; tier?: string; excludeName?: string }): Promise<FoundTarget[]> {
  let q = db.from('accommodation_rates')
    .select('id, hotel_name, property_name, city, tier, room_type, board_basis, supplier_id, reservations_email, contact_email, is_active')
    .eq('tenant_id', tenantId)
  if (where.ids) q = q.in('id', where.ids)
  if (where.city) q = q.ilike('city', where.city)
  if (where.tier) q = q.eq('tier', where.tier)
  const { data } = await q.limit(where.ids ? where.ids.length : 200)
  const rows = (data ?? []).filter(r => where.ids || r.is_active !== false)
  const supplierEmails = await emailsOfSuppliers(db, tenantId, rows.map(r => r.supplier_id as string | null))
  return rows.map(r => {
    const name = clean(r.hotel_name) ?? clean(r.property_name) ?? 'Hotel'
    return {
      city: clean(r.city), tier: clean(r.tier), nights: null,
      target: {
        rate_table: 'accommodation_rates' as const, rate_id: r.id as string, supplier_id: (r.supplier_id as string | null) ?? null, name,
        email: clean(r.reservations_email) ?? clean(r.contact_email) ?? (r.supplier_id ? supplierEmails.get(r.supplier_id as string) ?? null : null),
        edit_link: '/rates/hotels', room_type: clean(r.room_type), board: clean(r.board_basis),
      },
    }
  }).filter(t => !where.excludeName || t.target.name.toLowerCase() !== where.excludeName.toLowerCase())
}

/** Nile cruises from the rates, with their supplier's address. */
async function cruiseTargets(db: Db, tenantId: string, where: { ids?: string[]; tier?: string; nights?: number | null; excludeName?: string }): Promise<FoundTarget[]> {
  let q = db.from('nile_cruises')
    .select('id, ship_name, tier, cabin_type, duration_nights, supplier_id, embark_city, is_active')
    .eq('tenant_id', tenantId)
  if (where.ids) q = q.in('id', where.ids)
  if (where.tier) q = q.eq('tier', where.tier)
  if (where.nights) q = q.eq('duration_nights', where.nights)
  const { data } = await q.limit(where.ids ? where.ids.length : 300)
  const rows = (data ?? []).filter(r => where.ids || r.is_active !== false)
  const supplierEmails = await emailsOfSuppliers(db, tenantId, rows.map(r => r.supplier_id as string | null))
  return rows.map(r => ({
    city: clean(r.embark_city), tier: clean(r.tier), nights: Number(r.duration_nights) || null,
    target: {
      rate_table: 'nile_cruises' as const, rate_id: r.id as string, supplier_id: (r.supplier_id as string | null) ?? null,
      name: clean(r.ship_name) ?? 'Nile cruise',
      email: r.supplier_id ? supplierEmails.get(r.supplier_id as string) ?? null : null,
      edit_link: r.supplier_id ? '/suppliers' : '/rates/cruises', room_type: clean(r.cabin_type), board: null,
    },
  })).filter(t => !where.excludeName || t.target.name.toLowerCase() !== where.excludeName.toLowerCase())
}

async function emailsOfSuppliers(db: Db, tenantId: string, ids: Array<string | null>): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((x): x is string => !!x))]
  if (!unique.length) return new Map()
  const { data } = await db.from('suppliers').select('id, email, contact_email').eq('tenant_id', tenantId).in('id', unique)
  const out = new Map<string, string>()
  for (const s of data ?? []) {
    const e = clean(s.email) ?? clean(s.contact_email)
    if (e) out.set(s.id as string, e)
  }
  return out
}

/** Other hotels or ships a person may also ask for a row: same city and tier (or same tier and length for a cruise), one per name. */
export async function alternativesFor(db: Db, tenantId: string, row: RateRow): Promise<RateTarget[]> {
  if (!row.tier || !row.target) return []
  const found = row.kind === 'hotel'
    ? (row.city ? await hotelTargets(db, tenantId, { city: row.city, tier: row.tier, excludeName: row.target.name }) : [])
    : await cruiseTargets(db, tenantId, { tier: row.tier, nights: row.details.nights, excludeName: row.target.name })
  // One per hotel or ship: the first rate with an email, else the first.
  const byName = new Map<string, RateTarget>()
  for (const f of found) {
    const k = f.target.name.toLowerCase()
    const had = byName.get(k)
    if (!had || (!had.email && f.target.email)) byName.set(k, f.target)
  }
  return [...byName.values()].sort((a, b) => Number(!!b.email) - Number(!!a.email) || a.name.localeCompare(b.name)).slice(0, 12)
}

/** A specific rate record as a target, if it is this company's (for an alternative the person picked). */
export async function targetById(db: Db, tenantId: string, table: string, id: string): Promise<RateTarget | null> {
  if (table === 'accommodation_rates') return (await hotelTargets(db, tenantId, { ids: [id] }))[0]?.target ?? null
  if (table === 'nile_cruises') return (await cruiseTargets(db, tenantId, { ids: [id] }))[0]?.target ?? null
  return null
}

/** The company's own Rate Request wording for this kind, else Autoura's. */
export async function templateFor(db: Db, tenantId: string, kind: RateRequestKind): Promise<EmailTemplate> {
  const { data } = await db.from('message_templates')
    .select('name, subject, body, updated_at')
    .eq('tenant_id', tenantId).eq('subcategory', TEMPLATE_SUBCATEGORY[kind]).eq('channel', 'email').eq('is_active', true)
    .order('updated_at', { ascending: false }).limit(1)
  const t = data?.[0]
  if (t && clean(t.body)) return { source: 'company', name: t.name as string, subject: clean(t.subject) ?? DEFAULT_TEMPLATES[kind].subject, body: t.body as string }
  return DEFAULT_TEMPLATES[kind]
}

/** Who signs the email, and where replies go. */
export async function senderFor(db: Db, tenantId: string, user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> } | null): Promise<{ sender: Sender; replyTo: string | null; mailboxConnected: boolean; tenant: Record<string, unknown> | null }> {
  const [{ data: tenant }, { data: member }, { data: tokens }] = await Promise.all([
    db.from('tenants').select('company_name, company_phone, contact_email, email_domain, email_from_local, email_domain_status').eq('id', tenantId).maybeSingle(),
    user?.email
      ? db.from('team_members').select('name').eq('tenant_id', tenantId).ilike('email', user.email).limit(1).maybeSingle()
      : Promise.resolve({ data: null }),
    db.from('gmail_tokens').select('user_id, email_address, email').eq('tenant_id', tenantId),
  ])
  const meta = user?.user_metadata ?? {}
  const agent = clean(member?.name) ?? clean(meta.full_name) ?? clean(meta.name) ?? (user?.email ? user.email.split('@')[0] : '')
  const own = (tokens ?? []).find(t => t.user_id === user?.id)
  const anyBox = (tokens ?? [])[0]
  const box = clean(own?.email_address) ?? clean(own?.email) ?? clean(anyBox?.email_address) ?? clean(anyBox?.email)
  return {
    sender: { agent_name: agent ?? '', company_name: clean(tenant?.company_name) ?? '', company_phone: clean(tenant?.company_phone) ?? '' },
    // Replies must reach a mailbox Autoura syncs, or they can't be matched.
    replyTo: box ?? clean(tenant?.contact_email),
    mailboxConnected: (tokens ?? []).length > 0,
    tenant: tenant ?? null,
  }
}

export type { Stay }
export { MAX_ALTERNATIVES }
