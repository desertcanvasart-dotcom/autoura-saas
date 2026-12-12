import { describe, it, expect } from 'vitest'
import { stayChanges, fillStayServices } from '@/app/pricing-grid/lib/stay-changes'
import { gridCompleteness } from '@/app/pricing-grid/lib/grid-completeness'
import { applyBlockToGridDay, type GridBlock } from '@/lib/day-blocks/grid-apply'
import { SLOT_DEFINITIONS, type AllRates, type GridDay, type SelectedItem } from '@/app/pricing-grid/types'

const sel = (rateId: string, name = rateId, extra: Partial<SelectedItem> = {}): SelectedItem => ({ rateId, name, rateEur: 10, rateNonEur: 10, ...extra })

const day = (n: number, over: Partial<GridDay> & { picks?: Record<string, SelectedItem[]> } = {}): GridDay => {
  const { picks = {}, ...rest } = over
  return {
    id: `d${n}`, dayNumber: n, title: `Day ${n}`, city: '', description: '', isExpanded: false,
    slots: SLOT_DEFINITIONS.map(def => ({ slotId: def.slotId, selectedItems: picks[def.slotId] ?? [], customAmount: 0 })),
    ...rest,
  }
}

const rates = {
  accommodation: [
    { id: 'h-giza', name: 'Pyramids Park', rateEur: 50, rateNonEur: 50, city: 'Giza' },
    { id: 'h-cai', name: 'Barcelo Cairo', rateEur: 50, rateNonEur: 50, city: 'Cairo' },
  ],
  hotel_services: [
    { id: 'in-cai', name: 'Checkin Assist — Cairo', rateEur: 10, rateNonEur: 10, city: 'Cairo', category: 'all' },
    { id: 'out-cai', name: 'Checkout Assist — Cairo', rateEur: 10, rateNonEur: 10, city: 'Cairo', category: 'all' },
    { id: 'in-asw', name: 'Checkin Assist — Aswan', rateEur: 10, rateNonEur: 10, city: 'Aswan', category: 'all' },
    { id: 'out-lxr', name: 'Checkout Assist — Luxor', rateEur: 10, rateNonEur: 10, city: 'Luxor', category: 'all' },
    { id: 'out-any', name: 'Checkout Assist', rateEur: 8, rateNonEur: 8, category: 'all' },
  ],
} as unknown as AllRates

// ITN-S-2026-7466: two nights in Giza, fly to Aswan and board, three nights
// aboard, leave the ship in Luxor and fly to a Cairo hotel, fly home.
const trip = (): GridDay[] => [
  day(1, { city: 'Cairo', dayType: 'arrival', picks: { accommodation: [sel('h-giza')] } }),
  day(2, { city: 'Cairo', dayType: 'tour', picks: { accommodation: [sel('h-giza')] } }),
  day(3, { city: 'Aswan', dayType: 'cruise', hotelCheckIn: false, hotelCheckOut: false, picks: { cruise: [sel('ship')] } }),
  day(4, { city: 'Kom Ombo', dayType: 'cruise', picks: { cruise: [sel('ship')] } }),
  day(5, { city: 'Edfu', dayType: 'cruise', picks: { cruise: [sel('ship')] } }),
  day(6, { city: 'Luxor', dayType: 'tour', picks: { accommodation: [sel('h-cai')] } }),
  day(7, { city: 'Cairo', dayType: 'departure' }),
]

describe('where the stay changes, from the nights', () => {
  it('finds every check-out and check-in of the trip', () => {
    const c = stayChanges(trip(), rates)
    expect(c.map(x => [x.checkOutCity, x.checkInCity])).toEqual([
      [null, 'Giza'],
      [null, null],
      ['Giza', 'Aswan'], // leave the Giza hotel, board in Aswan
      [null, null],
      [null, null],
      ['Luxor', 'Cairo'], // leave the ship where it docks, a Cairo hotel tonight
      ['Cairo', null],
    ])
  })

  it('a day typed as a cruise day still checks out of last night\'s hotel', () => {
    expect(stayChanges(trip(), rates)[2]).toMatchObject({ checkOut: true, checkIn: true })
  })

  it('a night the customer books themselves needs no service', () => {
    const days = trip()
    days[1] = { ...days[1], ownHotel: { rateId: 'h-giza' } }
    expect(stayChanges(days, rates)[2].checkOut).toBe(false)
  })

  it('without the hotel list, the day\'s own city stands in', () => {
    const c = stayChanges(trip(), null)
    expect(c[2].checkOutCity).toBe('Cairo')
    expect(c[1].checkIn).toBe(false)
  })
})

describe('filling hotel services', () => {
  it('adds check-out in the city left and check-in where tonight is', () => {
    const { days, added } = fillStayServices(trip(), rates, { tier: 'standard', sellsHotels: true })
    const ids = (n: number) => days[n - 1].slots.find(s => s.slotId === 'hotel_services')!.selectedItems.map(i => i.rateId)
    expect(ids(1)).toEqual(['in-cai'])
    expect(ids(2)).toEqual([])
    expect(ids(3)).toEqual(['out-cai', 'in-asw'])
    expect(ids(4)).toEqual([])
    expect(ids(6)).toEqual(['out-lxr', 'in-cai'])
    expect(ids(7)).toEqual(['out-cai'])
    expect(added).toContain('Day 3: check-in assistance in Aswan')
  })

  it('keeps what is picked and adds only the missing kind', () => {
    const days = trip()
    days[2] = { ...days[2], slots: days[2].slots.map(s => (s.slotId === 'hotel_services' ? { ...s, selectedItems: [sel('in-asw', 'Checkin Assist — Aswan')] } : s)) }
    const out = fillStayServices(days, rates, { tier: 'standard', sellsHotels: true }).days
    expect(out[2].slots.find(s => s.slotId === 'hotel_services')!.selectedItems.map(i => i.rateId)).toEqual(['in-asw', 'out-cai'])
  })

  it('adds nothing when the package sells no hotels', () => {
    const { added } = fillStayServices(trip(), rates, { tier: 'standard', sellsHotels: false })
    expect(added).toEqual([])
  })

  it('takes a rate for any city when the city has none', () => {
    const days = trip()
    days[5] = { ...days[5], city: 'Hurghada' }
    const out = fillStayServices(days, rates, { tier: 'standard', sellsHotels: true }).days
    expect(out[5].slots.find(s => s.slotId === 'hotel_services')!.selectedItems[0].rateId).toBe('out-any')
  })
})

describe('the completeness gate', () => {
  it('warns on a day that changes stay with no hotel services, whatever its marks say', () => {
    const issues = gridCompleteness(trip(), { packageType: 'cruise-land' }).issues.filter(i => i.code === 'missing-hotel_services')
    const day3 = issues.find(i => i.dayNumber === 3)
    expect(day3?.severity).toBe('warn')
    expect(day3?.message).toContain('check-in in Aswan')
    expect(issues.some(i => i.dayNumber === 6)).toBe(true)
    expect(issues.some(i => i.dayNumber === 2 || i.dayNumber === 4)).toBe(false)
  })
})

describe('a block over half a flight day', () => {
  const embark: GridBlock = {
    code: 'CRZ-EMBARK-ASW', name: 'Aswan sightseeing & cruise embarkation', shorthand: [], day_type: 'cruise', city: 'Aswan', to_city: null,
    night: 'on_board', night_place: null, attractions: [], photo_stops: [], guide: 'none',
    meals: { breakfast: { included: false, venue: null }, lunch: { included: false, venue: null }, dinner: { included: false, venue: null } },
    transport: 'day tour Aswan + transfer to the ship', assistance: ['boarding assist'], optional_extras: [], description: null, notes: null, source: null,
  }
  const blockRates = {
    route: [{ id: 'asw-car__van', name: 'Van — Aswan', rateEur: 40, rateNonEur: 40, service_type: 'day_tour', city: 'Aswan', origin_city: 'Aswan', route_name: 'Aswan sights', capacity_min: 1, capacity_max: 8 }],
    guide: [], meals: [], entrance_fees: [], flights: [], accommodation: [], experiences: [],
    airport_services: [], hotel_services: [], tipping: [], boat_rides: [], water: [], cruise: [],
  } as unknown as AllRates

  it('keeps the flight, its airport transfers and the day\'s title; boarding is a check-in', () => {
    const before = day(3, {
      title: 'Fly to Aswan & Nile Cruise Embarkation', city: 'Aswan',
      picks: { flights: [sel('fl-cai-asw')], route: [sel('apt-asw', 'Airport transfer Aswan', { serviceType: 'airport_transfer' })] },
    })
    const { day: after } = applyBlockToGridDay(before, embark, blockRates, 7)
    expect(after.title).toBe('Fly to Aswan & Nile Cruise Embarkation')
    expect(after.intercity).toBe('flight')
    expect(after.hotelCheckIn).toBe(true)
    expect(after.slots.find(s => s.slotId === 'route')!.selectedItems.some(i => i.rateId === 'apt-asw')).toBe(true)
  })

  it('a day with no flight takes the block\'s title as before', () => {
    const { day: after } = applyBlockToGridDay(day(3, { title: 'Aswan day' }), embark, blockRates, 7)
    expect(after.title).toBe('Aswan sightseeing & cruise embarkation')
    expect(after.intercity).toBe('none')
  })
})
