// ============================================
// POST /api/rates/hotels/from-sheet — save checked prices to ONE hotel rate
// ============================================
// As the cruise route: one rate at a time, so each saves whole or says why
// not. Either:
//   rate_id + updated_at  add the accepted dates to a saved rate (save-sheet.ts)
//   new_rate              create the rate with them

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { checkHotelZone } from '@/lib/rates/hotel-zone'
import { legacyColumnMirror } from '@/lib/rates/rate-seasons'
import { boardOf } from '@/lib/rates/sheet-reader/hotel-plan'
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
    const save = readSave(body, 'accommodation')
    if (typeof save === 'string') return refuse(save, 400)
    const board = resolveVocabularyKey(await loadVocabulary(supabase, 'board_basis'), text(body.board_basis))
    if (!board) return refuse(msg('Choose the meal plan from your list.'), 400)

    if (body.rate_id) {
      return await saveToRate(supabase, tenant_id, 'accommodation', body, save, row =>
        boardOf({ board_basis: row.board_basis as string | null }) === board ? null : 'This rate has another meal plan. One rate holds one meal plan.')
    }

    // ── A new rate ────────────────────────────────────────────────────────
    const n = (body.new_rate ?? {}) as Body
    const supplierId = text(n.supplier_id, 40), printedName = text(n.property_name), city = text(n.city, 80), room = text(n.room)
    if (!supplierId || !printedName || !city) return refuse(msg('A new hotel needs its supplier, name and city.'), 400)
    const tier = resolveVocabularyKey(await loadVocabulary(supabase, 'tier'), text(n.tier))
    if (!tier) return refuse(msg('Choose the tier from your list.'), 400)
    const zone = await checkHotelZone(supabase, tenant_id, city, text(n.zone, 60))
    if (!zone.ok) return refuse(zone.error, 400)
    const seasons = newPeriods(save.accepted, 'accommodation')
    if (typeof seasons === 'string') return refuse(seasons, 400)

    const { data: supplier } = await supabase.from('suppliers').select('id, name').eq('id', supplierId).eq('tenant_id', tenant_id).maybeSingle()
    if (!supplier) return refuse(msg('Supplier not found.'), 404)

    // Saved twice (a second click, a colleague): the second is refused.
    const { data: siblings, error: siblingsError } = await supabase
      .from('accommodation_rates').select('id, property_name, city').eq('tenant_id', tenant_id).eq('supplier_id', supplierId).eq('is_active', true)
    if (siblingsError) throw siblingsError
    const low = (v: unknown) => String(v ?? '').trim().toLowerCase()
    const known = (name: string) => (siblings ?? []).some(s => low(s.property_name) === low(name) && low(s.city) === low(city))
    const twin = msg('This hotel is already in your rates. Compare again, then save.')
    if (known(printedName)) return refuse(twin, 409, { stale: true })
    const property = await resolveRateProperty(supabase, { tenantId: tenant_id, propertyType: 'hotel', supplierId, name: printedName })
    const name = property.name || printedName
    if (known(name)) return refuse(twin, 409, { stale: true })

    const base = `ACC-${codePart(city).slice(0, 3)}-${codePart(name)}`.slice(0, 44)
    const { data: taken } = await supabase.from('accommodation_rates').select('service_code').eq('tenant_id', tenant_id).ilike('service_code', `${base}%`)
    const first = seasons[0].rates
    // As the rate form does, for readers of the older columns.
    const rooms = (side: 'eur' | 'non_eur') => {
      const ppd = first[`ppd_${side}`]
      return { [`single_rate_${side}`]: ppd + first[`single_supplement_${side}`], [`double_rate_${side}`]: ppd * 2, [`triple_rate_${side}`]: (ppd - first[`triple_reduction_${side}`]) * 3 }
    }

    const { data: created, error: insertError } = await supabase
      .from('accommodation_rates')
      .insert({
        tenant_id,
        service_code: uniqueServiceCode(base, (taken ?? []).map(t => t.service_code)),
        property_name: name, property_type: 'hotel', supplier_id: supplierId, supplier_name: supplier.name,
        ...(property.property_id ? { property_id: property.property_id } : {}),
        city, zone: zone.zone, board_basis: board, tier, is_preferred: false, is_active: true,
        rate_currency: save.currency,
        // The one place the form shows which room was chosen.
        notes: room ? `Prices are for: ${room}` : null,
        ...rooms('eur'), ...(first.ppd_non_eur > 0 ? rooms('non_eur') : {}),
        seasons: seasons as never, ...legacyColumnMirror(seasons, 'accommodation'),
      })
      .select('id').single()
    if (insertError) throw insertError
    return NextResponse.json({ success: true, data: { id: created.id, created: true } }, { status: 201 })
  } catch (error) {
    console.error('POST hotels/from-sheet error:', error)
    return refuse(msg('This rate could not be saved. Please try again.'), 500)
  }
}
