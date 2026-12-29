// ============================================
// Before a quote goes out: prices used outside their dates
// ============================================
// Every way out asks this beside the "no price" check: email, WhatsApp, the
// web page link, the PDF, the trip's share link. The person confirms the list
// once; who and when is kept (migration 570). A price that was not on the
// list when they confirmed is asked about again.

import type { SupabaseClient } from '@supabase/supabase-js'
import { nightDate } from '@/lib/rates/night-rates'
import {
  DATED_TABLES, expiredLines, expiredRefusal, isDatedTable, snapshotExpired, validityOf,
  type DatedLine, type ExpiredPrice, type Validity,
} from './expired-prices'

/** The dates of these rate rows, by `table:id`. Throws when they cannot be read. */
export async function loadValidity(db: SupabaseClient, refs: readonly { table: string; id: string }[], tenantId?: string | null): Promise<Map<string, Validity>> {
  const out = new Map<string, Validity>()
  await Promise.all(DATED_TABLES.map(async table => {
    const ids = [...new Set(refs.filter(r => r.table === table).map(r => r.id))]
    for (let i = 0; i < ids.length; i += 100) {
      let q = db.from(table).select('id, rate_valid_from, rate_valid_to').in('id', ids.slice(i, i + 100))
      if (tenantId) q = q.eq('tenant_id', tenantId)
      const { data, error } = await q
      if (error) throw new Error(`reading the dates of ${table}: ${error.message}`)
      for (const row of data ?? []) out.set(`${table}:${row.id}`, validityOf(row))
    }
  }))
  return out
}

interface TripDay {
  day_number: number | null
  date: string | null
  services: Array<{ service_name: string | null; description: string | null; rate_table: string | null; rate_id: string | null }> | null
}

/** A trip line's rate: its pin, or a boat ride's id in its description (rate-pin.ts). */
function rateOfLine(s: NonNullable<TripDay['services']>[number]): { table: string; id: string } | null {
  if (s.rate_id && isDatedTable(s.rate_table)) return { table: s.rate_table, id: s.rate_id }
  const boat = s.description?.match(/^\[pricing-grid:boat_rides\].*\|rate_id:([0-9a-f-]{36})/i)
  return boat ? { table: 'activity_rates', id: boat[1] } : null
}

async function tripExpired(db: SupabaseClient, tenantId: string, itineraryId: string): Promise<ExpiredPrice[]> {
  const trip = await db.from('itineraries').select('start_date').eq('id', itineraryId).eq('tenant_id', tenantId).maybeSingle()
  if (trip.error) throw new Error(trip.error.message)
  if (!trip.data) return []
  const { data, error } = await db.from('itinerary_days')
    .select('day_number, date, services:itinerary_services!itinerary_services_day_id_fkey(service_name, description, rate_table, rate_id)')
    .eq('itinerary_id', itineraryId)
  if (error) throw new Error(error.message)
  const lines: DatedLine[] = []
  for (const day of (data ?? []) as unknown as TripDay[]) {
    const date = day.date ?? nightDate(trip.data.start_date as string | null, Number(day.day_number))
    for (const s of day.services ?? []) {
      const rate = rateOfLine(s)
      if (rate) lines.push({ ...rate, name: s.service_name ?? 'Service', day: day.day_number, date })
    }
  }
  return lines.length ? expiredLines(lines, await loadValidity(db, lines, tenantId)) : []
}

/** What is being sent: a trip (and any quote made from it), or a partner's calculator quote. */
export interface SentRecord {
  itinerary_id?: unknown
  b2b_quote_id?: unknown
  services_snapshot?: unknown
}

/** What the check reads of a quote: its trip's lines, or a calculator quote's own. */
export const sentRecord = (type: 'b2c' | 'b2b', quote: { id?: unknown; itinerary_id?: unknown; services_snapshot?: unknown }): SentRecord =>
  ({ itinerary_id: quote.itinerary_id, services_snapshot: quote.services_snapshot, ...(type === 'b2b' ? { b2b_quote_id: quote.id } : {}) })

type Subject = { column: 'itinerary_id' | 'b2b_quote_id'; id: string }
const subjectOf = (r: SentRecord): Subject | null =>
  typeof r.itinerary_id === 'string' ? { column: 'itinerary_id', id: r.itinerary_id }
    : typeof r.b2b_quote_id === 'string' ? { column: 'b2b_quote_id', id: r.b2b_quote_id } : null

/** What somebody already confirmed for it. Unread = nothing: the person is asked. */
async function alreadyConfirmed(db: SupabaseClient, tenantId: string, on: Subject): Promise<string[]> {
  const { data, error } = await db.from('expired_price_confirmations').select('prices').eq('tenant_id', tenantId).eq(on.column, on.id)
  if (error) {
    console.error('[expired-prices] confirmations not read:', error.message)
    return []
  }
  return (data ?? []).flatMap(row => (Array.isArray(row.prices) ? (row.prices as unknown as ExpiredPrice[]).map(p => p.key) : []))
}

export interface ExpiredAnswer { status: number; json: Record<string, unknown> }

/**
 * Why it may not go yet, or null when it may. `confirmed`: the keys the person
 * was shown and said yes to; they are recorded unless `record` is false.
 */
export async function expiredGate(
  db: SupabaseClient, tenantId: string, record: SentRecord,
  by: { userId: string | null | undefined; confirmed: readonly string[]; record?: boolean },
): Promise<ExpiredAnswer | null> {
  const on = subjectOf(record)
  if (!on) return null
  let expired: ExpiredPrice[]
  try {
    expired = on.column === 'itinerary_id' ? await tripExpired(db, tenantId, on.id) : snapshotExpired(record.services_snapshot)
  } catch (e) {
    console.error('[expired-prices]', (e as Error).message)
    return { status: 500, json: { success: false, error: 'Could not check the dates of the prices. Try again.' } }
  }
  if (expired.length === 0) return null
  const before = await alreadyConfirmed(db, tenantId, on)
  const refused = expiredRefusal(expired, [...before, ...by.confirmed])
  if (refused) return { status: 422, json: refused }

  const now = expired.filter(e => !before.includes(e.key))
  if (now.length > 0 && by.record !== false) {
    const { error } = await db.from('expired_price_confirmations')
      .insert({ tenant_id: tenantId, [on.column]: on.id, confirmed_by: by.userId ?? null, prices: now } as never)
    // They did confirm: what went wrong is ours, and the next send asks again.
    if (error) console.error('[expired-prices] confirmation not kept:', error.message)
  }
  return null
}
