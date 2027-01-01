// ============================================
// /api/resources/transportation — routes and the vehicles priced on them
// ============================================
// GET  — every transportation_rates row for the tenant (one row per vehicle
//        per route; the page groups them into routes)
// POST — save a ROUTE: { route fields…, vehicles: [{ vehicle_type, rate_eur,
//        rate_non_eur?, capacity_min?, capacity_max? }], existing_ids?: [] }
//        Writes one row per offered vehicle, updating the route's existing
//        rows (existing_ids) in place and deleting the ones no longer
//        offered. Vehicle types are the tenant's vocabulary keys; labels are
//        accepted and resolved. Migration 337: the tall shape is the only
//        shape — there are no per-class columns any more.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { rateCurrencyWriteField } from '@/lib/rates/rate-currency'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { costsDenied, roleDenied } from '@/lib/api-role-gate'
import { loadVocabularyForTenant } from '@/lib/vocabulary-server'
import { resolveVocabularyKey } from '@/lib/vocabulary'
import { resolveCardSights, resolveZoneChoice } from '@/lib/rates/city-zones'
import { loadCityZones } from '@/lib/rates/hotel-zone'
import { duplicateTransportCardMessage } from '@/lib/rates/transport-duplicate'
import { cleanPeoplePrices, parsePeoplePrices } from '@/lib/pricing/people-prices'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
    }
    const hidden = costsDenied(authResult.role)
    if (hidden) return hidden
    const searchParams = request.nextUrl.searchParams
    const city = searchParams.get('city')
    const serviceType = searchParams.get('serviceType')
    const vehicleType = searchParams.get('vehicleType')
    const supplierId = searchParams.get('supplier_id')
    const activeOnly = searchParams.get('activeOnly') === 'true'

    let query = (createAdminClient() as any)
      .from('transportation_rates')
      .select('*')
      .eq('tenant_id', authResult.tenant_id)
      .order('city', { ascending: true })
      .order('service_type', { ascending: true })
      .order('route_name', { ascending: true })
      .order('capacity_max', { ascending: true })
    if (city) query = query.eq('city', city)
    if (serviceType) query = query.eq('service_type', serviceType)
    if (vehicleType) query = query.eq('vehicle_type', vehicleType)
    if (supplierId) query = query.eq('supplier_id', supplierId)
    if (activeOnly) query = query.eq('is_active', true)

    const { data, error } = await query
    if (error) {
      console.error('Error fetching transportation rates:', error)
      return NextResponse.json({ error: msg('Failed to fetch transportation rates') }, { status: 500 })
    }
    return NextResponse.json((data || []).map((rate: any) => ({ ...rate, base_rate_non: rate.base_rate_non_eur })))
  } catch (error) {
    console.error('Error in transportation rates GET:', error)
    return NextResponse.json({ error: msg('Internal server error') }, { status: 500 })
  }
}

export interface VehiclePayload {
  vehicle_type: string
  rate_eur?: string | number
  rate_non_eur?: string | number
  capacity_min?: string | number
  capacity_max?: string | number
  /** A jeep: the whole car's price with 1 person, 2, 3 … Its length is what
   *  one car takes. Not sent = the card keeps the list it has. */
  people_prices?: Array<string | number> | null
}

/** Route-level code — one per route, no vehicle suffix. */
function routeCode(body: Record<string, any>): string {
  const city = String(body.city || '').toUpperCase().replace(/\s+/g, '-')
  const type = String(body.service_type || '').toUpperCase().replace(/_/g, '-')
  const dest = body.destination_city ? '-TO-' + String(body.destination_city).toUpperCase().replace(/\s+/g, '-') : ''
  return `${city}-${type}${dest}`
}

/**
 * Save a route: one row per offered vehicle. `existingIds` are the route's
 * current rows (from the page's grouping); a vehicle already on the route is
 * updated, a new one inserted, a vehicle left blank deleted.
 */
export async function saveRoute(tenantId: string, body: Record<string, any>, existingIds: string[]): Promise<{ status: number; json: Record<string, unknown> }> {
  const admin = createAdminClient() as any
  if (!body.city || !body.service_type) {
    return { status: 400, json: { success: false, error: msg('City and service type are required') } }
  }
  // A legacy single-vehicle payload is one vehicle.
  const vehiclesIn: VehiclePayload[] = Array.isArray(body.vehicles)
    ? body.vehicles
    : body.vehicle_type ? [{ vehicle_type: body.vehicle_type, rate_eur: body.base_rate_eur, rate_non_eur: body.base_rate_non_eur ?? body.base_rate_non, capacity_min: body.capacity_min, capacity_max: body.capacity_max }] : []

  const vocab = await loadVocabularyForTenant(admin, tenantId, 'vehicle_type')
  const offered: Array<{ key: string; rate_eur: number; rate_non_eur: number; capacity_min: number | null; capacity_max: number | null; people_prices?: number[] | null }> = []
  for (const v of vehiclesIn) {
    const byPeople = Array.isArray(v.people_prices) && v.people_prices.some(p => String(p ?? '').trim() !== '') ? v.people_prices : null
    const list = byPeople ? cleanPeoplePrices(byPeople, vocab.find(i => i.key === v.vehicle_type)?.label ?? String(v.vehicle_type)) : null
    if (list && !list.ok) return { status: 400, json: { success: false, error: list.error } }
    const rate = list?.ok ? list.full : Number(v.rate_eur)
    if (!Number.isFinite(rate) || rate <= 0) continue // blank = not offered on this route
    const key = vocab.length ? resolveVocabularyKey(vocab, v.vehicle_type) : String(v.vehicle_type || '').trim().toLowerCase()
    if (!key) return { status: 400, json: { success: false, error: `Vehicle "${v.vehicle_type}" is not in your vehicle list (Settings → Your vocabulary)` } }
    const min = Math.trunc(Number(v.capacity_min)); const max = byPeople ? byPeople.length : Math.trunc(Number(v.capacity_max))
    if (Number.isFinite(min) && Number.isFinite(max) && min > max) {
      return { status: 400, json: { success: false, error: `${key}: capacity min cannot exceed max` } }
    }
    if (offered.some(o => o.key === key)) return { status: 400, json: { success: false, error: `Vehicle "${key}" is listed twice` } }
    offered.push({
      key, rate_eur: rate,
      // One price per car: the form shows one, so the second column follows it.
      rate_non_eur: rate,
      capacity_min: Number.isFinite(min) && min > 0 ? min : null,
      capacity_max: Number.isFinite(max) && max > 0 ? max : null,
      ...(list?.ok ? { people_prices: list.prices } : v.people_prices !== undefined ? { people_prices: null } : {}),
    })
  }
  if (offered.length === 0) return { status: 400, json: { success: false, error: msg('At least one vehicle needs a rate') } }

  // The route's current rows, by vehicle key.
  let existing: any[] = []
  if (existingIds.length) {
    const { data } = await admin.from('transportation_rates').select('*').eq('tenant_id', tenantId).in('id', existingIds)
    existing = data ?? []
  }
  // A field the request does not carry keeps the route's stored value: the
  // edit form has no origin, duration or includes, and saving a price
  // wrote all three as null — and the engine finds transport by duration and
  // its pickup area, so a CSV-imported half-day route stopped matching.
  const kept = (field: 'origin_city' | 'duration' | 'includes') =>
    body[field] !== undefined ? (body[field] || null) : (existing[0]?.[field] ?? null)

  // The card's pickup area (migration 471): one of its city's zones, by key
  // or name; blank = the city's default. Not sent = the stored value.
  let zone: string | null = existing[0]?.zone ?? null
  const cityZones = await loadCityZones(admin, tenantId)
  if (body.zone !== undefined) {
    const choice = resolveZoneChoice(cityZones, body.city, body.zone, { what: 'card', allowAny: true })
    if (!choice.ok) return { status: 400, json: { success: false, error: choice.error } }
    zone = choice.zone
  } else if (zone) {
    // A kept area that is not one of the (possibly new) city's goes back to the default.
    const kept = resolveZoneChoice(cityZones, body.city, zone, { what: 'card', allowAny: true })
    zone = kept.ok ? kept.zone : null
  }
  // The sights a sightseeing card covers (migration 471): names on the
  // agency's own fee sheet. Not sent = the stored list.
  let coversSights: string[] = existing[0]?.covers_sights ?? []
  if (body.covers_sights !== undefined) {
    const { data: fees, error: feeError } = await admin.from('entrance_fees').select('attraction_name').eq('tenant_id', tenantId)
    if (feeError) return { status: 500, json: { success: false, error: `Failed to read your sights: ${feeError.message}` } }
    const sights = resolveCardSights(body.covers_sights, (fees ?? []).map((f: { attraction_name: string }) => f.attraction_name))
    if (!sights.ok) return { status: 400, json: { success: false, error: sights.error } }
    coversSights = sights.sights
  }

  const routeFields = {
    ...rateCurrencyWriteField(body),
    route_name: body.route_name || routeCode(body),
    service_type: body.service_type,
    city: body.city,
    origin_city: kept('origin_city'),
    destination_city: body.destination_city || null,
    duration: kept('duration'),
    includes: kept('includes'),
    zone,
    covers_sights: coversSights,
    is_active: body.is_active !== undefined ? body.is_active : true,
    // The transport company (migration 355) — one per route, on every row.
    // Several companies may each price the same route (migration 460).
    supplier_id: body.supplier_id || null,
    updated_at: new Date().toISOString(),
  }

  // Same service, city, route name, area, vehicle and supplier = the same card.
  const sameCard = (vehicle: string) => ({ status: 409, json: { success: false, error: duplicateTransportCardMessage({
    vehicle,
    routeName: routeFields.route_name,
    city: routeFields.city,
    areaLabel: cityZones.find(z => z.key === zone && z.city.trim().toLowerCase() === String(routeFields.city ?? '').trim().toLowerCase())?.label ?? null,
    hasSupplier: Boolean(routeFields.supplier_id),
    coversSights: coversSights,
  }) } })

  const byKey = new Map<string, any>(existing.map(r => [String(r.vehicle_type || '').toLowerCase(), r]))
  const out: any[] = []

  for (const v of offered) {
    const row = {
      ...routeFields,
      vehicle_type: v.key,
      base_rate_eur: v.rate_eur,
      base_rate_non_eur: v.rate_non_eur,
      capacity_min: v.capacity_min,
      capacity_max: v.capacity_max,
    }
    const current = byKey.get(v.key)
    // The list is written when it says something: a new one, or one replaced.
    if (v.people_prices !== undefined && (v.people_prices || parsePeoplePrices(current?.people_prices))) {
      Object.assign(row, { people_prices: v.people_prices })
    }
    if (current) {
      const { data, error } = await admin.from('transportation_rates').update(row).eq('id', current.id).eq('tenant_id', tenantId).select().single()
      if (error) {
        // Renaming a card onto another one's route name / area / supplier.
        if (error.code === '23505') return sameCard(v.key)
        return { status: 500, json: { success: false, error: `Failed to update ${v.key}: ${error.message}` } }
      }
      out.push(data); byKey.delete(v.key)
    } else {
      // A vehicle added to a starred route carries the route's star, so the
      // company stays the default for every vehicle it drives there.
      const { data, error } = await admin.from('transportation_rates').insert({ ...row, tenant_id: tenantId, is_preferred: existing.some(r => r.is_preferred === true) }).select().single()
      if (error) {
        // Several companies may price one route (migration 460) — but each
        // company once; and the sights listed don't make it a different card.
        if (error.code === '23505') return sameCard(v.key)
        return { status: 500, json: { success: false, error: `Failed to add ${v.key}: ${error.message}` } }
      }
      out.push(data)
    }
  }
  // Vehicles no longer offered on this route.
  const gone = [...byKey.values()].map(r => r.id)
  if (gone.length) {
    const { error } = await admin.from('transportation_rates').delete().eq('tenant_id', tenantId).in('id', gone)
    if (error) return { status: 500, json: { success: false, error: `Failed to remove vehicles: ${error.message}` } }
  }
  return { status: 200, json: { success: true, data: out.map(r => ({ ...r, base_rate_non: r.base_rate_non_eur })) } }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
    }
    // Rates and suppliers are the managers' area (the sidebar's Suppliers &
    // Rates group); RLS checks only the tenant, so the role is checked here.
    const denied = roleDenied(authResult.role, 'manage')
    if (denied) return denied
    const body = await request.json()
    const existingIds = Array.isArray(body.existing_ids) ? body.existing_ids.map(String) : []
    const { status, json } = await saveRoute(authResult.tenant_id!, body, existingIds)
    return NextResponse.json(json, { status: status === 200 && existingIds.length === 0 ? 201 : status })
  } catch (error) {
    console.error('Error in transportation rates POST:', error)
    return NextResponse.json({ error: msg('Internal server error') }, { status: 500 })
  }
}
