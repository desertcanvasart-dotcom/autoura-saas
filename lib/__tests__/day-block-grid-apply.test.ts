import { describe, it, expect } from 'vitest'
import { applyBlockToGridDay, type GridBlock } from '@/lib/day-blocks/grid-apply'
import { SLOT_DEFINITIONS, type AllRates, type GridDay } from '@/app/pricing-grid/types'

const emptyDay = (over: Partial<GridDay> = {}): GridDay => ({
  id: 'd1', dayNumber: 2, title: 'Day 2', city: '', description: '', isExpanded: false,
  slots: SLOT_DEFINITIONS.map(def => ({ slotId: def.slotId, selectedItems: [], customAmount: 0 })),
  ...over,
})

const vehicles = (id: string, service_type: string, origin: string, destination: string | null = null) => [
  { id: `${id}__sedan`, name: `Sedan — ${origin}`, rateEur: 40, rateNonEur: 40, service_type, city: origin, origin_city: origin, destination_city: destination, capacity_min: 1, capacity_max: 2 },
  { id: `${id}__van`, name: `Van — ${origin}`, rateEur: 70, rateNonEur: 70, service_type, city: origin, origin_city: origin, destination_city: destination, capacity_min: 3, capacity_max: 7 },
]

const rates = {
  route: [
    // The out-of-town route first: an in-city tour must still pick the in-city one.
    ...vehicles('cai-alx', 'day_tour', 'Cairo', 'Alexandria'),
    ...vehicles('cai-tour', 'day_tour', 'Cairo'),
    ...vehicles('lxr-asw', 'intercity_transfer', 'Luxor', 'Aswan'),
    ...vehicles('cai-apt', 'airport_transfer', 'Cairo'),
    ...vehicles('lxr-apt', 'airport_transfer', 'Luxor'),
  ],
  guide: [
    { id: 'g-cai', name: 'English (Egyptologist)', rateEur: 50, rateNonEur: 50, city: 'Cairo' },
    { id: 'g-asw-a', name: 'English (Assistant)', rateEur: 20, rateNonEur: 20, city: 'Aswan' },
  ],
  airport_services: [], hotel_services: [], tipping: [], boat_rides: [], experiences: [], water: [], cruise: [],
  accommodation: [
    { id: 'h-cai', name: 'Mena House Cairo (standard | BB)', rateEur: 90, rateNonEur: 90, city: 'Cairo' },
  ],
  entrance_fees: [
    { id: 'f-giza', name: 'Giza Pyramids', rateEur: 20, rateNonEur: 20, city: 'Giza', child_discount_percent: 50 },
    { id: 'f-gem', name: 'Grand Egyptian Museum', rateEur: 30, rateNonEur: 30, city: 'Cairo' },
    { id: 'f-cat', name: 'Catacombs of Kom El Shoqafa', rateEur: 10, rateNonEur: 10, city: 'Alexandria' },
  ],
  flights: [
    { id: 'fl-1', name: 'EgyptAir CAI→LXR (economy)', rateEur: 80, rateNonEur: 80, city: 'CAI', route_from: 'CAI', route_to: 'LXR' },
  ],
  meals: [
    { id: 'm-cai-l', name: 'Lunch - Andrea (Cairo)', rateEur: 15, rateNonEur: 15, city: 'Cairo', category: 'Lunch' },
    { id: 'm-alx-l', name: 'Lunch - Fish Market (Alexandria)', rateEur: 18, rateNonEur: 18, city: 'Alexandria', category: 'Lunch' },
  ],
} as unknown as AllRates

const meals = (lunch: string | null, dinner: string | null = null) => ({
  breakfast: { included: false, venue: null },
  lunch: { included: lunch !== null, venue: lunch },
  dinner: { included: dinner !== null, venue: dinner },
})

const block = (over: Partial<GridBlock>): GridBlock => ({
  code: 'X', name: 'X', shorthand: [], day_type: 'tour', city: 'Cairo', to_city: null, night: 'same', night_place: null,
  attractions: [], photo_stops: [], guide: 'none', meals: meals(null), transport: null, assistance: [],
  optional_extras: [], description: null, notes: null, source: null,
  ...over,
})

const ids = (day: GridDay, slotId: string) => day.slots.find(s => s.slotId === slotId)!.selectedItems.map(i => i.rateId)

describe('a day tour block', () => {
  const giza = block({
    code: 'CAI-GIZ-GEM', name: 'Giza Pyramids, Sphinx & GEM', city: 'Cairo', description: 'Your day begins …',
    attractions: ['Giza Plateau', 'Grand Egyptian Museum'], photo_stops: ['Great Sphinx'], guide: 'egyptologist', meals: meals('restaurant'),
    attraction_checks: [
      { name: 'Giza Plateau', ok: true, fees: ['Giza Pyramids'] },
      { name: 'Grand Egyptian Museum', ok: true, fees: ['Grand Egyptian Museum'] },
    ],
  })

  it('keeps each ticket\'s child discount', () => {
    const { day } = applyBlockToGridDay(emptyDay(), giza, rates, 4)
    expect(day.slots.find(s => s.slotId === 'entrance_fees')!.selectedItems.map(i => i.childDiscountPercent)).toEqual([50, undefined])
  })

  it('takes its title, city, description and type, and picks its services from the rates', () => {
    const { day, filled, toPick } = applyBlockToGridDay(emptyDay(), giza, rates, 4)
    expect(day).toMatchObject({ title: 'Giza Pyramids, Sphinx & GEM', city: 'Cairo', description: 'Your day begins …', dayType: 'tour', overnight: true, hasSightseeing: true, intercity: 'none' })
    // The alias's fee name, not the block's wording.
    expect(ids(day, 'entrance_fees')).toEqual(['f-giza', 'f-gem'])
    expect(ids(day, 'guide')).toEqual(['g-cai'])
    expect(ids(day, 'meals')).toEqual(['m-cai-l'])
    // The van fits four.
    expect(ids(day, 'route')).toEqual(['cai-tour__van'])
    expect(filled).toEqual(['2 entrance fee(s)', 'guide', 'lunch', 'transport'])
    expect(toPick).toEqual([])
  })

  it('picks the guide in the trip’s language when the city has one', () => {
    const withSpanish = {
      ...rates,
      guide: [
        { id: 'g-cai-es', name: 'Spanish (Egyptologist)', rateEur: 55, rateNonEur: 55, city: 'Cairo', language: 'Spanish', category: 'Egyptologist' },
        { id: 'g-cai-en', name: 'English (Egyptologist)', rateEur: 50, rateNonEur: 50, city: 'Cairo', language: 'English', category: 'Egyptologist' },
      ],
    }
    // Without a language: the first listed — how one trip got Spanish on one day, English on another.
    expect(ids(applyBlockToGridDay(emptyDay(), giza, withSpanish, 4).day, 'guide')).toEqual(['g-cai-es'])
    expect(ids(applyBlockToGridDay(emptyDay(), giza, withSpanish, 4, { guideLanguage: 'English' }).day, 'guide')).toEqual(['g-cai-en'])
    // A language the city has no guide in: the city's guide still comes.
    expect(ids(applyBlockToGridDay(emptyDay(), giza, withSpanish, 4, { guideLanguage: 'German' }).day, 'guide')).toEqual(['g-cai-es'])
  })

  it('remembers which block the day was built from', () => {
    expect(applyBlockToGridDay(emptyDay(), giza, rates, 4).day.blockCode).toBe(giza.code)
  })

  it('keeps the hotel the day already had: a day tour books no bed', () => {
    const withHotel = emptyDay({ slots: emptyDay().slots.map(s => s.slotId === 'accommodation' ? { ...s, selectedItems: [{ rateId: 'h-cai', name: 'Mena House', rateEur: 90, rateNonEur: 90 }] } : s) })
    expect(ids(applyBlockToGridDay(withHotel, giza, rates, 2).day, 'accommodation')).toEqual(['h-cai'])
  })
})

describe('a half-day block', () => {
  const card = (id: string, route_name: string, covers_sights: string[] = [], over = {}) =>
    vehicles(id, 'half_day', 'Cairo').map(o => ({ ...o, route_name, covers_sights, ...over }))
  const withCards = (...cards: unknown[][]) => ({ ...rates, route: [...(rates.route as unknown[]), ...cards.flat()] }) as unknown as AllRates
  const gem = (transport: string | null) => block({
    attractions: ['GEM'], attraction_checks: [{ name: 'GEM', ok: true, fees: ['Grand Egyptian Museum'] }], transport,
  })
  const route = (b: GridBlock, r: AllRates, pax = 2) => ids(applyBlockToGridDay(emptyDay(), b, r, pax).day, 'route')
  const dahshur = card('h-dah', 'Half Day Dahshur', ['Dahshur'])
  const plain = card('h-any', 'HOTEL-HALF-DAY')
  const museum = card('h-gem', 'HOTEL-HALF-DAY-MUSEUM', ['Grand Egyptian Museum'])

  it('takes the half-day car, not the full-day one, in the vehicle that fits', () => {
    expect(route(gem('day tour Cairo, 4h'), withCards(dahshur, plain))).toEqual(['h-any__sedan'])
    expect(route(gem('half day'), withCards(dahshur, plain), 4)).toEqual(['h-any__van'])
  })

  it('takes the card that lists its sights before one that lists none', () => {
    expect(route(gem('half day'), withCards(plain, museum))).toEqual(['h-gem__sedan'])
  })

  it('takes the card its transport line names, over the sights, and the longest name', () => {
    expect(route(gem('half day Cairo, HOTEL-HALF-DAY'), withCards(museum, plain))).toEqual(['h-any__sedan'])
    expect(route(gem('half day Cairo, HOTEL-HALF-DAY-MUSEUM'), withCards(plain, museum))).toEqual(['h-gem__sedan'])
  })

  it('leaves a far pickup area for when there is nothing else', () => {
    const far = card('h-far', 'Half Day (New Cairo)', [], { default_area: false, rateEur: 10 })
    expect(route(gem('4h'), withCards(far, plain))).toEqual(['h-any__sedan'])
    expect(route(gem('4h'), withCards(far))).toEqual(['h-far__sedan'])
  })

  it('takes the full-day car when no half-day card fits', () => {
    expect(route(gem('half day'), rates)).toEqual(['cai-tour__sedan'])
    expect(route(gem('half day'), withCards(dahshur))).toEqual(['cai-tour__sedan'])
  })

  it('changes nothing for a full day, or a block that gives no length', () => {
    expect(route(gem('day tour Cairo, 8h'), withCards(plain))).toEqual(['cai-tour__sedan'])
    expect(route(gem(null), withCards(plain))).toEqual(['cai-tour__sedan'])
  })
})

describe('a day trip out of town', () => {
  it('finds the day tour that goes to the city, and lunch there', () => {
    const alx = block({ code: 'CAI-ALX', city: 'Alexandria', attractions: ['Catacombs of Kom El Shoqafa'], guide: 'egyptologist', meals: meals('restaurant') })
    const { day, toPick } = applyBlockToGridDay(emptyDay(), alx, rates, 2)
    expect(ids(day, 'route')).toEqual(['cai-alx__sedan'])
    expect(ids(day, 'meals')).toEqual(['m-alx-l'])
    expect(ids(day, 'entrance_fees')).toEqual(['f-cat'])
    // No guide rate in Alexandria: the operator picks one, nothing is guessed.
    expect(toPick).toEqual(['Guide in Alexandria'])
    expect(ids(day, 'guide')).toEqual([])
  })
})

describe('a day trip from a hotel in another city', () => {
  const cairoHotel = () => emptyDay({ slots: emptyDay().slots.map(s => s.slotId === 'accommodation' ? { ...s, selectedItems: [{ rateId: 'h-cai', name: 'Mena House', rateEur: 90, rateNonEur: 90 }] } : s) })
  const alx = block({ code: 'CAI-ALX', city: 'Alexandria', attractions: ['Catacombs of Kom El Shoqafa'], guide: 'none' })
  const withRoutes = (...route: unknown[]) => ({ ...rates, route: [...(rates.route as unknown[]), ...route] }) as unknown as AllRates

  it('takes the Intercity Day Trip from the hotel’s city, not a tour inside Alexandria', () => {
    const r = withRoutes(
      ...vehicles('alx-tour', 'day_tour', 'Alexandria'),
      ...vehicles('cai-alx-ovn', 'intercity_overnight', 'Cairo', 'Alexandria'),
      ...vehicles('cai-alx-trip', 'intercity_day_trip', 'Cairo', 'Alexandria'),
    )
    const { day, toPick } = applyBlockToGridDay(cairoHotel(), alx, r, 2)
    expect(ids(day, 'route')).toEqual(['cai-alx-trip__sedan'])
    // The night stays in Cairo.
    expect(ids(day, 'accommodation')).toEqual(['h-cai'])
    expect(toPick).toEqual([])
  })

  it('falls back to a day tour on that road', () => {
    const { day } = applyBlockToGridDay(cairoHotel(), alx, withRoutes(...vehicles('alx-tour', 'day_tour', 'Alexandria')), 2)
    expect(ids(day, 'route')).toEqual(['cai-alx__sedan'])
  })

  it('with no rate for the road there and back, asks — never the overnight rate or a tour inside the city', () => {
    const noRoad = { ...rates, route: [
      ...vehicles('alx-tour', 'day_tour', 'Alexandria'),
      ...vehicles('cai-alx-ovn', 'intercity_overnight', 'Cairo', 'Alexandria'),
    ] } as unknown as AllRates
    const { day, toPick } = applyBlockToGridDay(cairoHotel(), alx, noRoad, 2)
    expect(ids(day, 'route')).toEqual([])
    expect(toPick).toEqual(['Day trip Cairo → Alexandria and back (Intercity Day Trip)'])
  })
})

describe('a hotel next door is no day trip', () => {
  it('a Cairo tour from a Giza hotel takes the Cairo tour', () => {
    const r = { ...rates, accommodation: [{ id: 'h-giz', name: 'Marriott Mena House | Giza', rateEur: 90, rateNonEur: 90, city: 'Giza' }] } as unknown as AllRates
    const gizaHotel = emptyDay({ slots: emptyDay().slots.map(s => s.slotId === 'accommodation' ? { ...s, selectedItems: [{ rateId: 'h-giz', name: 'Mena House', rateEur: 90, rateNonEur: 90 }] } : s) })
    const { day, toPick } = applyBlockToGridDay(gizaHotel, block({ city: 'Cairo', attractions: ['Grand Egyptian Museum'] }), r, 2)
    expect(ids(day, 'route')).toEqual(['cai-tour__sedan'])
    expect(toPick).toEqual([])
  })
})

describe('a transfer', () => {
  it('by road takes the agency’s Intercity Drop-off', () => {
    const r = { ...rates, route: [...vehicles('lxr-asw-drop', 'intercity_dropoff', 'Luxor', 'Aswan')] } as unknown as AllRates
    const { day, toPick } = applyBlockToGridDay(emptyDay(), block({ day_type: 'transfer', city: 'Luxor', to_city: 'Aswan', night: 'move', transport: 'road' }), r, 2)
    expect(ids(day, 'route')).toEqual(['lxr-asw-drop__sedan'])
    expect(toPick).toEqual(['Hotel in Aswan'])
  })

  it('by road: the route from the city to the next, and the hotel there is the operator’s pick', () => {
    const withHotel = emptyDay({ slots: emptyDay().slots.map(s => s.slotId === 'accommodation' ? { ...s, selectedItems: [{ rateId: 'h-cai', name: 'Mena House', rateEur: 90, rateNonEur: 90 }] } : s) })
    const { day, toPick } = applyBlockToGridDay(withHotel, block({ day_type: 'transfer', city: 'Luxor', to_city: 'Aswan', night: 'move', transport: 'road Luxor-Aswan' }), rates, 2)
    expect(day).toMatchObject({ dayType: 'transfer', intercity: 'road', city: 'Luxor' })
    expect(ids(day, 'route')).toEqual(['lxr-asw__sedan'])
    // A Cairo hotel is not a night in Aswan.
    expect(ids(day, 'accommodation')).toEqual([])
    expect(toPick).toEqual(['Hotel in Aswan'])
  })

  it('by air: the flight, and the airport transfer at each end', () => {
    const { day, toPick } = applyBlockToGridDay(emptyDay(), block({
      day_type: 'transfer', city: 'Cairo', to_city: 'Luxor', night: 'move', transport: 'flight + airport transfers both ends',
      assistance: ['check-out', 'airport both ends', 'check-in'],
    }), rates, 2)
    expect(day).toMatchObject({ intercity: 'flight', airportArrival: true, airportDeparture: true, hotelCheckIn: true, hotelCheckOut: true })
    expect(ids(day, 'flights')).toEqual(['fl-1'])
    expect(ids(day, 'route')).toEqual(['cai-apt__sedan', 'lxr-apt__sedan'])
    expect(toPick).toEqual(['Hotel in Luxor'])
  })
})

describe('the night', () => {
  it('a departure has none: hotel and cruise go, the airport transfer comes', () => {
    const withHotel = emptyDay({ slots: emptyDay().slots.map(s => s.slotId === 'accommodation' ? { ...s, selectedItems: [{ rateId: 'h-cai', name: 'Mena House', rateEur: 90, rateNonEur: 90 }] } : s) })
    const { day } = applyBlockToGridDay(withHotel, block({ day_type: 'departure', city: 'Cairo', night: 'none', assistance: ['hotel check-out', 'airport departure'] }), rates, 2)
    expect(day).toMatchObject({ overnight: false, airportDeparture: true, hotelCheckOut: true, airportArrival: false })
    expect(ids(day, 'accommodation')).toEqual([])
    expect(ids(day, 'route')).toEqual(['cai-apt__sedan'])
  })

  it('a night the block includes (a camp) books no hotel, and its camp dinner is not a meal line', () => {
    const { day, filled } = applyBlockToGridDay(emptyDay(), block({ day_type: 'transfer', city: 'Bahariya Oasis', night: 'included', night_place: 'White Desert camp', meals: meals('restaurant', 'camp') }), rates, 2)
    expect(ids(day, 'accommodation')).toEqual([])
    expect(ids(day, 'meals')).toEqual([])
    expect(filled).toContain('night included (White Desert camp)')
  })
})

describe('an assistant instead of a guide', () => {
  it('takes the assistant rate, never the Egyptologist', () => {
    const { day } = applyBlockToGridDay(emptyDay(), block({ city: 'Aswan', guide: 'assistant' }), rates, 2)
    expect(ids(day, 'guide')).toEqual(['g-asw-a'])
  })
})

describe('an attraction with no fee', () => {
  it('is listed to pick, and the rest still price', () => {
    const { day, toPick } = applyBlockToGridDay(emptyDay(), block({ attractions: ['Grand Egyptian Museum', 'Baron Palace'] }), rates, 2)
    expect(ids(day, 'entrance_fees')).toEqual(['f-gem'])
    expect(toPick).toContain('Entrance fee: Baron Palace')
  })
})

describe('an overnight trip out and back over two days (ITN-S-2026-1757)', () => {
  // As the rates have it: from Aswan, back to Aswan, the place in the name.
  const r = {
    ...rates,
    route: [
      ...vehicles('asw-abs-same', 'intercity_day_trip', 'Aswan', 'Aswan').map(o => ({ ...o, name: 'Hotel → Abu Simbel → Hotel (Same Day)' })),
      ...vehicles('asw-abs-ovn', 'intercity_overnight', 'Aswan', 'Aswan').map(o => ({ ...o, name: 'Hotel → Abu Simbel → Hotel (Next Day Return)' })),
    ],
  } as unknown as AllRates
  it('the day out takes the overnight car, once', () => {
    const out = block({ code: 'ASW-ABS-OVN-1', day_type: 'transfer', city: 'Aswan', to_city: 'Abu Simbel', night: 'move', transport: 'road Aswan-Abu Simbel' })
    const { day, toPick } = applyBlockToGridDay(emptyDay(), out, r, 2)
    expect(ids(day, 'route')).toEqual(['asw-abs-ovn__sedan'])
    expect(toPick).toEqual(['Hotel in Abu Simbel'])
  })
  it('the day back has no car of its own', () => {
    const back = block({ code: 'ASW-ABS-OVN-2', day_type: 'transfer', city: 'Abu Simbel', to_city: 'Aswan', night: 'move', transport: 'road Abu Simbel-Aswan' })
    const { day, filled, toPick } = applyBlockToGridDay(emptyDay(), back, r, 2)
    expect(ids(day, 'route')).toEqual([])
    expect(toPick.some(t => /Road transfer/.test(t))).toBe(false)
    expect(filled.join(' ')).toMatch(/way back is in the Aswan → Abu Simbel overnight trip/)
  })
})

// Owner, 2026-12-15: the felucca and the Nubian village boat are for guests who
// come to the dock; a car from the hotel is an extra.
describe('a boat-only block', () => {
  const boats = {
    ...rates,
    route: [...rates.route, ...vehicles('asw-tour', 'day_tour', 'Aswan')],
    boat_rides: [
      { id: 'b-fel', name: 'Felucca', rateEur: 12, rateNonEur: 12, city: 'Aswan' },
      { id: 'b-fel-cai', name: 'Felucca', rateEur: 14, rateNonEur: 14, city: 'Cairo' },
      { id: 'b-phi', name: 'Philae Temple Boat Ride', rateEur: 14, rateNonEur: 14, city: 'Aswan' },
    ],
    experiences: [{ id: 'x-nub', name: 'Nubian Village', rateEur: 69, rateNonEur: 69, city: 'Aswan' }],
  } as unknown as AllRates
  it('the boat at its activity price, and no car', () => {
    const felucca = applyBlockToGridDay(emptyDay(), block({ name: 'Felucca around the islands', city: 'Aswan', transport: 'felucca, no car', guide: 'egyptologist', photo_stops: ['Elephantine Island'] }), boats, 3)
    expect(ids(felucca.day, 'boat_rides')).toEqual(['b-fel'])
    expect(ids(felucca.day, 'route')).toEqual([])
    const nubian = applyBlockToGridDay(emptyDay(), block({ name: 'Nubian village by boat', city: 'Aswan', transport: 'motorboat, no car' }), boats, 3)
    expect(ids(nubian.day, 'experiences')).toEqual(['x-nub'])
    expect(ids(nubian.day, 'route')).toEqual([])
    expect(nubian.toPick).toEqual([])
  })
  it('a block that does not say so keeps its car', () => {
    const { day } = applyBlockToGridDay(emptyDay(), block({ name: 'Felucca around the islands', city: 'Aswan', transport: 'transfer + felucca', guide: 'egyptologist', photo_stops: ['Elephantine Island'] }), boats, 3)
    expect(ids(day, 'route')).toHaveLength(1)
  })
})

// The Japanese guide is priced under Luxor and covers Aswan too: an Aswan block
// on a Japanese trip took the English guide, and no Japanese tip (2026-12-15).
describe('a guide price that covers several cities', () => {
  const guides = {
    ...rates,
    guide: [
      { id: 'ja-lxr', name: 'Japanese (egyptologist)', rateEur: 80, rateNonEur: 80, city: 'Luxor', cities: ['Luxor', 'Aswan'], language: 'Japanese', languages: ['Japanese'] },
      { id: 'en-asw', name: 'English (egyptologist)', rateEur: 40, rateNonEur: 40, city: 'Aswan', cities: ['Aswan'], language: 'English', languages: ['English'] },
    ],
  } as unknown as AllRates
  const pick = (guideLanguage?: string) =>
    ids(applyBlockToGridDay(emptyDay(), block({ city: 'Aswan', guide: 'egyptologist' }), guides, 2, { guideLanguage }).day, 'guide')
  it('is taken in each of its cities, in the trip\'s language', () => {
    expect(pick('Japanese')).toEqual(['ja-lxr'])
    expect(pick('English')).toEqual(['en-asw'])
  })
  it('the city\'s own guide stays first when no language is set', () => {
    expect(pick()).toEqual(['en-asw'])
  })
})
