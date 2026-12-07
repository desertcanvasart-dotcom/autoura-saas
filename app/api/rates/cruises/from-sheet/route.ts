// ============================================
// POST /api/rates/cruises/from-sheet — save checked prices to ONE cruise rate
// ============================================
// The checking screen sends one rate at a time, so each either saves whole or
// says why not. Either:
//   rate_id + updated_at  add the accepted dates to a saved rate
//   new_rate              create the rate with them
// Saved periods are merged here from what the database holds now
// (merge-periods.ts), never replaced by a list the browser sent. A rate that
// changed since it was compared is refused, so the person compares again.

import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { SUPPORTED_CURRENCIES } from '@/lib/currency'
import { isRealIsoDate } from '@/lib/rates/calendar-date'
import { cruiseLengthsToStore } from '@/lib/rates/cruise-ppd'
import { sanitizeSailingDays } from '@/lib/rates/cruise-sailing'
import { getTenantRunCurrency } from '@/lib/rates/run-currency'
import { RATE_FIELDS, legacyColumnMirror, ratePeriodCapError, sanitizeSeasons, seasonsForRow } from '@/lib/rates/rate-seasons'
import { NO_EU_PRICE } from '@/lib/rates/sheet-reader/cruise-plan'
import { mergePeriods, periodKey, type AcceptedPeriod } from '@/lib/rates/sheet-reader/merge-periods'
import { codePart, uniqueServiceCode } from '@/lib/rates/unique-code'
import { resolveRateProperty } from '@/lib/suppliers/resolve-property'
import { resolveVocabularyKey } from '@/lib/vocabulary'
import { loadVocabulary } from '@/lib/vocabulary-server'

export const dynamic = 'force-dynamic'

const refuse = (error: string, status: number, extra: object = {}) => NextResponse.json({ success: false, error, ...extra }, { status })
const text = (v: unknown, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const FIELDS: readonly string[] = RATE_FIELDS.cruise
const MAX_AMOUNT = 1_000_000
// What seasonsForRow reads: the periods, or the season columns of a rate from
// before periods.
const PERIOD_COLUMNS = 'id, updated_at, rate_currency, seasons, low_season_start, low_season_end, high_season_start, high_season_end, peak_season_1_start, peak_season_1_end, peak_season_2_start, peak_season_2_end, ppd_eur, single_supplement_eur, triple_reduction_eur, ppd_non_eur, single_supplement_non_eur, triple_reduction_non_eur, high_season_ppd_eur, high_season_single_supplement_eur, high_season_triple_reduction_eur, high_season_ppd_non_eur, high_season_single_supplement_non_eur, high_season_triple_reduction_non_eur, peak_season_ppd_eur, peak_season_single_supplement_eur, peak_season_triple_reduction_eur, peak_season_ppd_non_eur, peak_season_single_supplement_non_eur, peak_season_triple_reduction_non_eur'

/** The accepted dates, or the reason they cannot be saved. */
function readPeriods(input: unknown): AcceptedPeriod[] | string {
  if (!Array.isArray(input) || input.length === 0) return 'Nothing was chosen to save.'
  const out: AcceptedPeriod[] = []
  const seen = new Set<string>()
  for (const raw of input) {
    const p = (raw ?? {}) as Record<string, unknown>
    const from = text(p.from, 10), to = text(p.to, 10)
    if (!isRealIsoDate(from) || !isRealIsoDate(to) || to < from) return 'A period has missing or wrong dates.'
    if (seen.has(`${from}|${to}`)) return 'The same dates were sent twice.'
    seen.add(`${from}|${to}`)
    const rates: Record<string, number> = {}
    for (const [k, v] of Object.entries((p.rates ?? {}) as Record<string, unknown>)) {
      if (!FIELDS.includes(k) || typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > MAX_AMOUNT) return 'A price is not valid.'
      rates[k] = v
    }
    // A side of the rate is its nightly price AND its single supplement: a
    // blank supplement would be stored as 0, a single paying nothing extra.
    const priced = ['eur', 'non_eur'].filter(s => `ppd_${s}` in rates)
    if (priced.length === 0 || priced.some(s => !(rates[`ppd_${s}`] > 0) || !(`single_supplement_${s}` in rates))) return 'A period has no price, or no single supplement.'
    out.push({ from, to, name: text(p.name, 80) || `${from} – ${to}`, rates })
  }
  return out
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth()
    if (auth.error !== null) return refuse(auth.error, auth.status)
    const denied = roleDenied(auth.role, 'manage')
    if (denied) return denied
    const { supabase, tenant_id } = auth
    if (!supabase || !tenant_id) return refuse('Authentication failed', 401)

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) return refuse('Nothing was sent.', 400)
    const currency = text(body.currency, 3)
    if (!(SUPPORTED_CURRENCIES as readonly string[]).includes(currency)) return refuse('Choose the currency.', 400)
    const accepted = readPeriods(body.periods)
    if (typeof accepted === 'string') return refuse(accepted, 400)

    // ── A saved rate ──────────────────────────────────────────────────────
    if (body.rate_id) {
      const { data: row, error } = await supabase.from('nile_cruises').select(PERIOD_COLUMNS).eq('id', text(body.rate_id, 40)).eq('tenant_id', tenant_id).maybeSingle()
      if (error) throw error
      if (!row) return refuse('This rate no longer exists.', 404, { stale: true })
      const changed = 'Someone changed this rate after you compared it. Compare again, then save.'
      if (!row.updated_at || row.updated_at !== body.updated_at) return refuse(changed, 409, { stale: true })

      const saved = seasonsForRow(row, 'cruise')
      const rowCurrency = row.rate_currency || await getTenantRunCurrency(supabase, tenant_id)
      if (rowCurrency !== currency) return refuse(`This rate is in ${rowCurrency} and the sheet is in ${currency}. One rate holds one currency.`, 409)

      const offered = new Set((Array.isArray(body.offered) ? body.offered : []).filter((k): k is string => typeof k === 'string'))
      accepted.forEach(a => offered.add(periodKey(a)))
      const merged = mergePeriods(saved, accepted, offered)
      if (merged.some(m => accepted.some(a => periodKey(a) === periodKey(m)) && !(Number(m.rates.ppd_eur) > 0))) return refuse(NO_EU_PRICE, 400)
      const cap = ratePeriodCapError(merged, 'cruise')
      if (cap) return refuse(cap, 400)
      const seasons = sanitizeSeasons(merged, 'cruise')
      if (!seasons) return refuse('These periods could not be saved.', 400)

      const { data: updated, error: updateError } = await supabase
        .from('nile_cruises')
        // JSONB columns are typed as Json; the periods are plain data.
        .update({ seasons: seasons as never, ...legacyColumnMirror(seasons, 'cruise') })
        .eq('id', row.id).eq('tenant_id', tenant_id).eq('updated_at', row.updated_at)
        .select('id').maybeSingle()
      if (updateError) throw updateError
      if (!updated) return refuse(changed, 409, { stale: true })
      return NextResponse.json({ success: true, data: { id: updated.id, created: false } })
    }

    // ── A new rate ────────────────────────────────────────────────────────
    const n = (body.new_rate ?? {}) as Record<string, unknown>
    const supplierId = text(n.supplier_id, 40), shipName = text(n.ship_name)
    const embark = text(n.embark_city, 80), disembark = text(n.disembark_city, 80)
    const nights = cruiseLengthsToStore(n.nights)
    if (!supplierId || !shipName || !embark || !disembark || nights?.length !== 1) return refuse('A new rate needs its ship, nights, start city and end city.', 400)
    const [cabins, tiers] = [await loadVocabulary(supabase, 'cruise_cabin'), await loadVocabulary(supabase, 'tier')]
    const cabin = resolveVocabularyKey(cabins, text(n.cabin_type)), tier = resolveVocabularyKey(tiers, text(n.tier))
    if (!cabin) return refuse('Choose the cabin type from your list.', 400)
    if (!tier) return refuse('Choose the tier from your list.', 400)
    const category = resolveVocabularyKey(tiers, text(n.ship_category)) ?? tier

    const { data: supplier } = await supabase.from('suppliers').select('id').eq('id', supplierId).eq('tenant_id', tenant_id).maybeSingle()
    if (!supplier) return refuse('Supplier not found.', 404)
    const ship = await resolveRateProperty(supabase, { tenantId: tenant_id, propertyType: 'ship', supplierId, name: shipName })
    const name = ship.name || shipName

    // Saved twice (a second click, a colleague): the second is refused.
    const { data: siblings, error: siblingsError } = await supabase
      .from('nile_cruises').select('id, ship_name, cabin_type, embark_city, disembark_city, duration_nights').eq('tenant_id', tenant_id).eq('supplier_id', supplierId).eq('is_active', true)
    if (siblingsError) throw siblingsError
    const low = (v: unknown) => String(v ?? '').trim().toLowerCase()
    const twin = (siblings ?? []).some(s => low(s.ship_name) === low(name) && s.cabin_type === cabin && low(s.embark_city) === low(embark) && low(s.disembark_city) === low(disembark) && cruiseLengthsToStore(s.duration_nights)?.includes(nights[0]))
    if (twin) return refuse('This cruise is already in your rates. Compare again, then save.', 409, { stale: true })

    if (accepted.some(a => !(a.rates.ppd_eur > 0))) return refuse(NO_EU_PRICE, 400)
    const cap = ratePeriodCapError(accepted, 'cruise')
    if (cap) return refuse(cap, 400)
    const seasons = sanitizeSeasons(accepted, 'cruise')
    if (!seasons) return refuse('These periods could not be saved.', 400)
    const base = `CRUISE-${codePart(name)}-${nights[0]}N-${codePart(embark).slice(0, 3)}${codePart(disembark).slice(0, 3)}-${codePart(cabin)}`.slice(0, 44)
    const { data: taken } = await supabase.from('nile_cruises').select('cruise_code').eq('tenant_id', tenant_id).ilike('cruise_code', `${base}%`)
    const first = seasons[0].rates

    const { data: created, error: insertError } = await supabase
      .from('nile_cruises')
      .insert({
        tenant_id,
        cruise_code: uniqueServiceCode(base, (taken ?? []).map(t => t.cruise_code)),
        ship_name: name, ship_category: category, supplier_id: supplierId,
        ...(ship.property_id ? { property_id: ship.property_id } : {}),
        route_name: `${embark} to ${disembark}`, embark_city: embark, disembark_city: disembark,
        duration_nights: nights, sailing_days: sanitizeSailingDays(n.sailing_days),
        cabin_type: cabin, tier, is_preferred: false, is_active: true,
        rate_currency: currency, meals_included: 'full_board', sightseeing_included: false,
        // As the rate form does, for readers of the older columns.
        rate_single_eur: first.ppd_eur + first.single_supplement_eur,
        rate_double_eur: first.ppd_eur * 2,
        rate_triple_eur: first.ppd_eur > 0 ? (first.ppd_eur - first.triple_reduction_eur) * 3 : null,
        seasons: seasons as never, ...legacyColumnMirror(seasons, 'cruise'),
      })
      .select('id').single()
    if (insertError) throw insertError
    return NextResponse.json({ success: true, data: { id: created.id, created: true, ship_name: name } }, { status: 201 })
  } catch (error) {
    console.error('POST cruises/from-sheet error:', error)
    return refuse('This rate could not be saved. Please try again.', 500)
  }
}
