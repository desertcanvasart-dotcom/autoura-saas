// ============================================
// POST /api/rates/cruises/from-sheet — save checked prices to ONE cruise rate
// ============================================
// The checking screen sends one rate at a time, so each either saves whole or
// says why not. Either:
//   rate_id + updated_at  add the accepted dates to a saved rate (save-sheet.ts)
//   new_rate              create the rate with them

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { cruiseLengthsToStore } from '@/lib/rates/cruise-ppd'
import { sanitizeSailingDays } from '@/lib/rates/cruise-sailing'
import { legacyColumnMirror } from '@/lib/rates/rate-seasons'
import { bodyText as text, newPeriods, readSave, refuse, saveToRate, type Body } from '@/lib/rates/sheet-reader/save-sheet'
import { codePart, uniqueServiceCode } from '@/lib/rates/unique-code'
import { resolveRateProperty } from '@/lib/suppliers/resolve-property'
import { resolveVocabularyKey } from '@/lib/vocabulary'
import { loadVocabulary } from '@/lib/vocabulary-server'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth()
    if (auth.error !== null) return refuse(auth.error, auth.status)
    const denied = roleDenied(auth.role, 'manage')
    if (denied) return denied
    const { supabase, tenant_id } = auth
    if (!supabase || !tenant_id) return refuse(msg('Authentication failed'), 401)

    const body = (await request.json().catch(() => null)) as Body | null
    if (!body) return refuse(msg('Nothing was sent.'), 400)
    const save = readSave(body, 'cruise')
    if (typeof save === 'string') return refuse(save, 400)
    if (body.rate_id) return await saveToRate(supabase, tenant_id, 'cruise', body, save)

    // ── A new rate ────────────────────────────────────────────────────────
    const n = (body.new_rate ?? {}) as Body
    const supplierId = text(n.supplier_id, 40), shipName = text(n.ship_name)
    const embark = text(n.embark_city, 80), disembark = text(n.disembark_city, 80)
    const nights = cruiseLengthsToStore(n.nights)
    if (!supplierId || !shipName || !embark || !disembark || nights?.length !== 1) return refuse(msg('A new rate needs its ship, nights, start city and end city.'), 400)
    const [cabins, tiers] = [await loadVocabulary(supabase, 'cruise_cabin'), await loadVocabulary(supabase, 'tier')]
    const cabin = resolveVocabularyKey(cabins, text(n.cabin_type)), tier = resolveVocabularyKey(tiers, text(n.tier))
    if (!cabin) return refuse(msg('Choose the cabin type from your list.'), 400)
    if (!tier) return refuse(msg('Choose the tier from your list.'), 400)
    const category = resolveVocabularyKey(tiers, text(n.ship_category)) ?? tier

    const { data: supplier } = await supabase.from('suppliers').select('id').eq('id', supplierId).eq('tenant_id', tenant_id).maybeSingle()
    if (!supplier) return refuse(msg('Supplier not found.'), 404)
    const ship = await resolveRateProperty(supabase, { tenantId: tenant_id, propertyType: 'ship', supplierId, name: shipName })
    const name = ship.name || shipName

    // Saved twice (a second click, a colleague): the second is refused.
    const { data: siblings, error: siblingsError } = await supabase
      .from('nile_cruises').select('id, ship_name, cabin_type, embark_city, disembark_city, duration_nights').eq('tenant_id', tenant_id).eq('supplier_id', supplierId).eq('is_active', true)
    if (siblingsError) throw siblingsError
    const low = (v: unknown) => String(v ?? '').trim().toLowerCase()
    const twin = (siblings ?? []).some(s => low(s.ship_name) === low(name) && s.cabin_type === cabin && low(s.embark_city) === low(embark) && low(s.disembark_city) === low(disembark) && cruiseLengthsToStore(s.duration_nights)?.includes(nights[0]))
    if (twin) return refuse(msg('This cruise is already in your rates. Compare again, then save.'), 409, { stale: true })

    const seasons = newPeriods(save.accepted, 'cruise')
    if (typeof seasons === 'string') return refuse(seasons, 400)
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
        rate_currency: save.currency, meals_included: 'full_board', sightseeing_included: false,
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
    return refuse(msg('This rate could not be saved. Please try again.'), 500)
  }
}
