import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { currencySource, ratePin } from '@/lib/pricing/rate-pin'
import { recordSupplierCurrency } from '@/lib/pricing/line-supplier-currency'
import { supplierLinesFromServices } from '@/lib/bookings/booking-suppliers'
import { groupVehicleRowsToTiers, packageVehicleTiers } from '@/lib/pricing/grid-rates'

// A transport line was saved in the quote's currency only: the route slot's
// option ids are synthetic (`<keeper row>__<vehicle>`), so it was never pinned
// and its supplier currency never recorded. A booking then showed the guide in
// EGP but the car — contracted in EGP — in EUR.

const KEEPER = '2f734be0-d49d-461c-b185-032fdd5a0105'
const VEHICLE = '11111111-2222-4333-8444-555555555555'
const PKG = '99999999-8888-4777-8666-555555555555'

describe('the row a line’s supplier currency is read from', () => {
  const routeOptions = [{ id: `${KEEPER}__sedan`, row_id: VEHICLE, row_table: 'transportation_rates' }]

  it('a transport option: its vehicle’s own row, never the synthetic id — and still no pin', () => {
    expect(ratePin('route', `${KEEPER}__sedan`)).toEqual({})
    expect(currencySource('route', `${KEEPER}__sedan`, routeOptions)).toEqual({ table: 'transportation_rates', id: VEHICLE })
  })
  it('an AI-parsed line names the vehicle row itself', () => {
    expect(currencySource('route', VEHICLE, routeOptions)).toEqual({ table: 'transportation_rates', id: VEHICLE })
  })
  it('a pinned line: its pin', () => {
    expect(currencySource('guide', VEHICLE)).toEqual({ table: 'guide_rates', id: VEHICLE })
  })
  it('a boat ride: its activity row', () => {
    expect(currencySource('boat_rides', VEHICLE)).toEqual({ table: 'activity_rates', id: VEHICLE })
  })
  it('nothing guessed: an option no longer listed, water, a custom amount', () => {
    expect(currencySource('route', `${KEEPER}__bus`, routeOptions)).toBeNull()
    expect(currencySource('water', 'water-standard')).toBeNull()
    expect(currencySource('route', undefined, routeOptions)).toBeNull()
  })
})

describe('route options name the table their row is in', () => {
  it('a vehicle row → transportation_rates', () => {
    const opts = groupVehicleRowsToTiers([
      { id: VEHICLE, created_at: '2026-01-01', vehicle_type: 'sedan', base_rate_eur: 40, service_type: 'day_tour', city: 'Luxor', route_name: 'West Bank' },
    ] as never)
    expect(opts[0]).toMatchObject({ row_id: VEHICLE, row_table: 'transportation_rates' })
  })
  it('a transport package → b2b_transport_packages', () => {
    const opts = packageVehicleTiers([
      { id: PKG, package_name: 'P', origin_city: 'Luxor', destination_city: 'Aswan', duration_days: 3, vehicles: [{ vehicle_type: 'sedan', rate: 100 }] },
    ] as never, [])
    expect(opts[0]).toMatchObject({ row_id: PKG, row_table: 'b2b_transport_packages' })
  })
})

describe('the grid save records the transport line in the transport company’s currency', () => {
  function fakeDb(currencyByTable: Record<string, string>) {
    return {
      from: (table: string) => {
        if (table === 'exchange_rates') {
          return { select: () => ({ eq: async () => ({ data: [{ tenant_id: null, base_currency: 'EUR', target_currency: 'EGP', rate: 50, is_active: true }], error: null }) }) }
        }
        let ids: string[] = []
        const q = {
          select: () => q,
          in: (_c: string, v: string[]) => { ids = v; return q },
          eq: async () => ({ data: ids.map(id => ({ id, rate_currency: currencyByTable[table] })), error: null }),
        }
        return q
      },
    }
  }

  it('an EGP car on a EUR quote: EGP original kept, the line itself not pinned', async () => {
    const car: Record<string, unknown> = { service_type: 'transportation', unit_cost: 40, quantity: 1, total_cost: 40 }
    const guide: Record<string, unknown> = { service_type: 'guide', unit_cost: 60, quantity: 1, total_cost: 60, rate_table: 'guide_rates', rate_id: 'g1' }
    await recordSupplierCurrency(fakeDb({ transportation_rates: 'EGP', guide_rates: 'EGP' }) as never, 't1', 'EUR', [car, guide],
      new Map([[car, { table: 'transportation_rates', id: VEHICLE }]]))
    expect(car).toMatchObject({ supplier_currency: 'EGP', supplier_cost_original: 2000, exchange_rate_used: 0.02 })
    expect(car).not.toHaveProperty('rate_table')
    expect(car).not.toHaveProperty('rate_id')
    expect(guide).toMatchObject({ supplier_currency: 'EGP', supplier_cost_original: 3000 })

    // …so the booking lists the car, like the guide, in EGP — what the transport company is paid.
    const lines = supplierLinesFromServices(
      [{ ...car, id: 'c', day_number: 1 }, { ...guide, id: 'g', day_number: 1 }] as never, '2026-12-10', 2, 'EUR')
    expect(lines.map(l => [l.supplier_type, l.quoted_cost, l.cost_currency])).toEqual([
      ['transport', 2000, 'EGP'], ['guide', 3000, 'EGP'],
    ])
  })

  it('the client-facing amounts stay in the quote currency', async () => {
    const car: Record<string, unknown> = { unit_cost: 40, quantity: 1, total_cost: 40 }
    await recordSupplierCurrency(fakeDb({ transportation_rates: 'EGP' }) as never, 't1', 'EUR', [car],
      new Map([[car, { table: 'transportation_rates', id: VEHICLE }]]))
    expect(car).toMatchObject({ unit_cost: 40, total_cost: 40 })
  })

  it('the save route passes each unpinned line’s row to it', () => {
    const r = readFileSync('app/api/pricing-grid/save/route.ts', 'utf8')
    expect(r).toContain('currencySource(slot.slotId, item.rateId, routeOptions)')
    expect(r).toMatch(/recordSupplierCurrency\([\s\S]*?currencySources,\s*\)/)
  })
})
