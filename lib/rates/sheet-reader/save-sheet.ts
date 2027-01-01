// ============================================
// Saving checked prices to ONE rate, hotel or cruise (server side)
// ============================================
// Saved periods are merged here from what the database holds now
// (merge-periods.ts), never replaced by a list the browser sent. A rate that
// changed since it was compared is refused, so the person compares again.

import { msg } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import type { requireAuth } from '@/lib/supabase-server'
import { SUPPORTED_CURRENCIES } from '@/lib/currency'
import { isRealIsoDate } from '@/lib/rates/calendar-date'
import { getTenantRunCurrency } from '@/lib/rates/run-currency'
import { RATE_FIELDS, legacyColumnMirror, ratePeriodCapError, sanitizeSeasons, seasonsForRow, type RateSeason, type RateSeasonEntity } from '@/lib/rates/rate-seasons'
import { NO_EU_PRICE, otherCurrency } from './plan-core'
import { mergePeriods, periodKey, type AcceptedPeriod } from './merge-periods'

type Db = NonNullable<Extract<Awaited<ReturnType<typeof requireAuth>>, { error: null }>['supabase']>
export type Body = Record<string, unknown>

export const refuse = (error: string, status: number, extra: object = {}) => NextResponse.json({ success: false, error, ...extra }, { status })
export const bodyText = (v: unknown, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const MAX_AMOUNT = 1_000_000

/** The currency and accepted dates of a save call, or why they cannot be saved. */
export function readSave(body: Body, entity: RateSeasonEntity): { currency: string; accepted: AcceptedPeriod[] } | string {
  const currency = bodyText(body.currency, 3)
  if (!(SUPPORTED_CURRENCIES as readonly string[]).includes(currency)) return msg('Choose the currency.')
  if (!Array.isArray(body.periods) || body.periods.length === 0) return msg('Nothing was chosen to save.')
  const fields: readonly string[] = RATE_FIELDS[entity]
  const accepted: AcceptedPeriod[] = []
  const seen = new Set<string>()
  for (const raw of body.periods) {
    const p = (raw ?? {}) as Body
    const from = bodyText(p.from, 10), to = bodyText(p.to, 10)
    if (!isRealIsoDate(from) || !isRealIsoDate(to) || to < from) return msg('A period has missing or wrong dates.')
    if (seen.has(`${from}|${to}`)) return msg('The same dates were sent twice.')
    seen.add(`${from}|${to}`)
    const rates: Record<string, number> = {}
    for (const [k, v] of Object.entries((p.rates ?? {}) as Body)) {
      if (!fields.includes(k) || typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > MAX_AMOUNT) return msg('A price is not valid.')
      rates[k] = v
    }
    // A side of the rate is its nightly price AND its single supplement: a
    // blank supplement would be stored as 0, a single paying nothing extra.
    const priced = ['eur', 'non_eur'].filter(s => `ppd_${s}` in rates)
    if (priced.length === 0 || priced.some(s => !(rates[`ppd_${s}`] > 0) || !(`single_supplement_${s}` in rates))) return msg('A period has no price, or no single supplement.')
    accepted.push({ from, to, name: bodyText(p.name, 80) || `${from} – ${to}`, rates })
  }
  return { currency, accepted }
}

/** A new rate's periods, or why they cannot be saved. */
export function newPeriods(accepted: AcceptedPeriod[], entity: RateSeasonEntity): RateSeason[] | string {
  if (accepted.some(a => !(a.rates.ppd_eur > 0))) return NO_EU_PRICE
  return ratePeriodCapError(accepted) ?? sanitizeSeasons(accepted, entity) ?? msg('These periods could not be saved.')
}

// What seasonsForRow reads: the periods, or the season columns of a rate from
// before periods.
const OLD_PRICES = ['', 'high_season_', 'peak_season_'].flatMap(s => ['eur', 'non_eur'].flatMap(c => ['ppd', 'single_supplement', 'triple_reduction'].map(f => `${s}${f}_${c}`)))
const TABLES = {
  cruise: { table: 'nile_cruises', own: ['low_season_start', 'low_season_end', 'high_season_start', 'high_season_end', 'peak_season_1_start', 'peak_season_1_end', 'peak_season_2_start', 'peak_season_2_end'] },
  accommodation: { table: 'accommodation_rates', own: ['board_basis', 'low_season_from', 'low_season_to', 'high_season_from', 'high_season_to', 'peak_season_from', 'peak_season_to', 'peak_season_2_from', 'peak_season_2_to'] },
} as const

/** Add the accepted dates to a saved rate. `refuseRow`: one more reason not to. */
export async function saveToRate(
  supabase: Db, tenantId: string, entity: RateSeasonEntity, body: Body,
  { currency, accepted }: { currency: string; accepted: AcceptedPeriod[] },
  refuseRow: (row: Body) => string | null = () => null
): Promise<NextResponse> {
  const { table, own } = TABLES[entity]
  // The two tables share every column written here; the types know one.
  const rates = () => supabase.from(table as 'nile_cruises')
  const { data, error } = await rates().select(['id', 'updated_at', 'rate_currency', 'seasons', ...own, ...OLD_PRICES].join(', ')).eq('id', bodyText(body.rate_id, 40)).eq('tenant_id', tenantId).maybeSingle()
  if (error) throw error
  const row = data as unknown as (Body & { id: string; updated_at: string | null; rate_currency: string | null }) | null
  if (!row) return refuse(msg('This rate no longer exists.'), 404, { stale: true })
  const changed = msg('Someone changed this rate after you compared it. Compare again, then save.')
  if (!row.updated_at || row.updated_at !== body.updated_at) return refuse(changed, 409, { stale: true })

  const rowCurrency = row.rate_currency || await getTenantRunCurrency(supabase, tenantId)
  if (rowCurrency !== currency) return refuse(otherCurrency(rowCurrency, currency), 409)
  const why = refuseRow(row)
  if (why) return refuse(why, 409)

  const offered = new Set((Array.isArray(body.offered) ? body.offered : []).filter((k): k is string => typeof k === 'string'))
  accepted.forEach(a => offered.add(periodKey(a)))
  const merged = mergePeriods(seasonsForRow(row, entity), accepted, offered)
  if (merged.some(m => accepted.some(a => periodKey(a) === periodKey(m)) && !(Number(m.rates.ppd_eur) > 0))) return refuse(NO_EU_PRICE, 400)
  const cap = ratePeriodCapError(merged)
  if (cap) return refuse(cap, 400)
  const seasons = sanitizeSeasons(merged, entity)
  if (!seasons) return refuse(msg('These periods could not be saved.'), 400)

  const { data: updated, error: updateError } = await rates()
    // JSONB columns are typed as Json; the periods are plain data.
    .update({ seasons: seasons as never, ...legacyColumnMirror(seasons, entity) })
    .eq('id', row.id).eq('tenant_id', tenantId).eq('updated_at', row.updated_at)
    .select('id').maybeSingle()
  if (updateError) throw updateError
  if (!updated) return refuse(changed, 409, { stale: true })
  return NextResponse.json({ success: true, data: { id: updated.id, created: false } })
}
