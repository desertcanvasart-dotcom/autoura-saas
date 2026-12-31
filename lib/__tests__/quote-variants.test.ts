import { beforeEach, describe, expect, it, vi } from 'vitest'
import { calculateGrandTotals } from '@/app/pricing-grid/lib/calculator'
import { ownHotelNights, removeHotels, withOwnHotels } from '@/app/pricing-grid/lib/own-hotels'
import { buildGuideRateIndex, computeThroughoutGuideExtras } from '@/app/pricing-grid/lib/throughout-guide'
import type { GridConfig, GridDay, SelectedItem } from '@/app/pricing-grid/types'
import { askOf, currentChoices, levelMissing, makeVariant, notAsNamed, readVariantAsk, removeRestaurants, variantAddress, type VariantAsk } from '@/app/pricing-grid/lib/make-variant'
import type { RateOption } from '@/app/pricing-grid/types'
import { ownHotelsNote, readOwnHotels } from '@/lib/quotes/own-hotels'
import { priceFingerprint } from '@/lib/quotes/quote-link'
import { otherVersionBooking, toGroup } from '@/lib/quotes/quote-variants'
import { mainTripName, readVariantChoices, variantGuideNote, variantKey, variantLabels, variantName, variantNightsNote, variantNotes, variantTripName, withStart, type VariantChoices } from '@/lib/quotes/variant-choices'
import { holdGuideExtras, holdMainPrices, readMainLines } from '@/lib/pricing/main-prices'
import { repriceGridDays } from '@/lib/pricing/grid-reprice'
import { placesToFree } from '@/lib/pricing/variant-save'
import { otherVersionIds } from '@/lib/quotes/send-parts'
import { coverIncluded, coverNotIncluded, type StoryService } from '@/lib/trip-page/story'
import { summariseQuotes } from '@/lib/dashboard-metrics'

// docs/plans/WITH-WITHOUT-HOTEL.md, stage A, and docs/plans/QUOTE-VERSIONS.md, stages 1 to 3.

const sent = vi.hoisted(() => ({ email: [] as string[], whatsapp: [] as string[] }))
vi.mock('resend', () => ({ Resend: class { emails = { send: async (m: { html: string }) => { sent.email.push(m.html); return { data: { id: 'e' }, error: null } } } } }))
vi.mock('@/lib/whatsapp', () => ({ sendWhatsAppMessage: async (m: { body: string }) => { sent.whatsapp.push(m.body); return { success: true } } }))
vi.mock('@/lib/email-suppression', () => ({ suppressedAmong: async () => new Set() }))
vi.mock('@/lib/sender-tenant', () => ({ loadSenderTenant: async () => ({ company_name: 'Co' }) }))
vi.mock('@/lib/trip-page/one-link', () => ({ quoteBooking: async () => null, quoteLinkOpens: async () => true, openTripLinkToken: async (_db: unknown, _t: string, id: string) => `token-${id}` }))
vi.mock('@/lib/customer-page/host-check', () => ({ customerLinkBaseFor: async (_db: unknown, _t: string, base: string) => base }))
vi.mock('@/lib/customer-page/load-look', () => ({ loadCustomerLook: async () => (await import('@/lib/customer-page/look')).resolveCustomerLook({ tenant: null }) }))
vi.mock('@/lib/notifications', () => ({ notifyTeam: async () => undefined }))
vi.mock('@/lib/quotes/quote-link', async original => ({
  ...(await original<object>()),
  ensureQuoteLink: async (_db: unknown, o: { quoteId: string }) => ({ ok: true, link: { token: `token-${o.quoteId}` } }),
}))

const item = (rateId: string, name: string, rate: number) => ({ rateId, name, rateEur: rate, rateNonEur: rate }) as SelectedItem
const day = (dayNumber: number, slots: Record<string, SelectedItem[]>, over: Partial<GridDay> = {}): GridDay => ({
  id: `d${dayNumber}`, dayNumber, title: `Day ${dayNumber}`, city: 'Cairo', description: '', isExpanded: false,
  slots: Object.entries(slots).map(([slotId, selectedItems]) => ({ slotId, selectedItems, customAmount: 0 })) as GridDay['slots'], ...over,
})
const config = { pax: 2, passport: 'eu', marginPercent: 0, withGuide: true, guideMode: 'throughout', currency: 'EUR' } as unknown as GridConfig
const hotels = [{ id: 'h1', name: 'Pyramids Park Resort', kind: 'hotel' as const }, { id: 'h2', name: 'Mena House', kind: 'hotel' as const }]
const trip = () => [
  day(1, { accommodation: [item('h1', 'Pyramids Park Resort', 50)], airport_services: [item('a', 'Meet', 10)], hotel_services: [item('p', 'Porter', 5)] },
    { description: 'Transfer to the Pyramids Park Resort. Lunch at Mena House.' }),
  day(2, { cruise: [item('c1', 'Ship', 100)], meals: [item('m', 'Lunch', 12)] }),
  day(3, { accommodation: [item('k', 'White Desert Camp', 30)] }),
]
const ids = (d: GridDay) => d.slots.flatMap(s => s.selectedItems.map(i => i.rateId))

describe('taking the hotels out', () => {
  it('hotel nights and hotel services go; the ship, airport, meals and camp stay', () => {
    const r = removeHotels(trip(), hotels)
    expect(r.nights).toBe(1)
    expect(r.days.map(ids)).toEqual([['a'], ['c1', 'm'], ['k']])
    expect(r.days.map(d => !!d.ownHotel)).toEqual([true, false, false])
    const solo = { ...config, guideMode: 'spot' } as GridConfig
    const price = (days: GridDay[]) => calculateGrandTotals(days, solo).sellingPriceTotal
    expect(price(trip()) - price(r.days)).toBeGreaterThanOrEqual(100)
  })

  it('the text says "your hotel", and only for the hotel taken out', () => {
    const r = removeHotels(trip(), hotels)
    expect(r.days[0].description).toBe('Transfer to your hotel. Lunch at Mena House.')
    expect(r.notes.join(' ')).toMatch(/Day 1: the text named the hotel/)
  })

  it('Rates may have the city in the name where the text does not; a sight is never renamed', () => {
    const days = (id: string, name: string, description: string) => removeHotels([day(1, { accommodation: [item(id, name, 50)] }, { description })], [{ id, name, kind: 'hotel' }]).days[0].description
    expect(days('x', 'Pyramids Park Resort Cairo', 'Return to the Pyramids Park Resort, your base in Giza.')).toBe('Return to your hotel, your base in Giza.')
    expect(days('x', 'Pyramids Hotel Cairo', 'Visit the Pyramids.')).toBe('Visit the Pyramids.')
  })

  it("the travelling guide's bed stays in the price", () => {
    const index = buildGuideRateIndex({ accommodation: [{ id: 'h1', guide_rate_eur: 20 } as never] })
    const beds = (days: GridDay[]) => computeThroughoutGuideExtras(days, config, index).extras.filter(e => e.kind === 'bed').map(e => e.amountEur)
    expect(beds(removeHotels(trip(), hotels).days)).toEqual(beds(trip()))
    expect(beds(trip())).toEqual([20])
  })

  it('stored and reopened the same; a hotel put back is no longer their own', () => {
    const { days } = removeHotels(trip(), hotels)
    const stored = ownHotelNights(days, () => 'Giza')
    expect(stored).toEqual([{ day: 1, rate_id: 'h1', city: 'Giza' }])
    expect(withOwnHotels(days.map(d => ({ ...d, ownHotel: undefined })), stored)[0].ownHotel).toEqual({ rateId: 'h1' })
    expect(ownHotelNights(trip().map(d => ({ ...d, ownHotel: { rateId: 'h1' } })), () => 'Giza')).toBeNull()
  })
})

describe('what the customer reads', () => {
  const nights = readOwnHotels([{ day: 1, rate_id: 'h1', city: 'Giza' }, { day: 2, city: 'Giza' }, { day: 5, city: 'Aswan' }, { day: 'x' }, null])
  it('the pick-up cities once each; nothing on any other trip', () => {
    expect(ownHotelsNote(nights)).toBe('Pick-up from your hotel in Giza and Aswan. The price may change if it is outside the usual area.')
    expect(ownHotelsNote(readOwnHotels(null))).toBeNull()
  })

  it('a ship is not a hotel in "what is included"', () => {
    const ship = [{ dayNumber: 2, type: 'accommodation', kind: 'cruise', name: 'Ship' }] as unknown as StoryService[]
    expect(coverIncluded([], ship, [], [1]).map(i => i.heading)).not.toContain('Hotels')
    expect(coverNotIncluded([], ownHotelsNote(nights))[0].heading).toBe('Hotels')
    expect(coverNotIncluded([]).map(i => i.heading)).not.toContain('Hotels')
  })

  it('"what is included" never names one language for guides who speak two', () => {
    const line = (dayNumber: number, name: string) => ({ dayNumber, type: 'guide', kind: 'guide', name }) as unknown as StoryService
    const said = (lines: StoryService[], note: string | null = null) => coverIncluded([], lines, [], [], note)[0].text
    const mixed = [line(1, 'Spanish (egyptologist)'), line(2, 'English (egyptologist)')]
    expect(said([mixed[0]])).toBe('Spanish-speaking, on the touring days.')
    expect(said(mixed)).toBe('On the touring days.')
    expect(said(mixed, variantGuideNote({ guide: { language: 'Spanish', except: [2] } })))
      .toBe('On the touring days. Your guide speaks Spanish, except on day 2.')
  })
})

const guide = (id: string, language: string, cities: string[], rate: number) =>
  ({ id, name: `${language} (egyptologist)`, language, cities, category: 'egyptologist', rateEur: rate, rateNonEur: rate }) as RateOption
const guides = [guide('en', 'English', ['Cairo', 'Fayoum'], 50), guide('es', 'Spanish', ['Cairo', 'Luxor'], 70), guide('en-asw', 'English', ['Aswan'], 50), guide('nl', 'Dutch', ['Siwa'], 60)]
const NOTHING: VariantAsk = { hotels: false, level: null, ship: false, guide: null, restaurants: false, start: null }
const rates = { guides, hotels: [], ships: [] }
const ES: VariantChoices = { guide: { language: 'Spanish', main: 'English', except: [] } }

describe('another version: each choice changes only its own lines', () => {
  const guided = () => [
    day(1, { accommodation: [item('h1', 'Pyramids Park Resort', 50)], guide: [item('en', 'English (egyptologist)', 50)], meals: [item('b', 'Breakfast - Cafe', 5), item('l', 'Lunch - Duka', 12)] },
      { description: 'Lunch at a local restaurant.' }),
    day(2, { cruise: [item('c1', 'Ship', 100)], guide: [item('en-asw', 'English (egyptologist)', 50)], entrance_fees: [item('e', 'Philae', 9)] }, { city: 'Aswan', description: 'Lunch on board.' }),
    day(3, { route: [item('r', 'Car', 40)], meals: [] }),
  ]
  const typed = () => { const d = guided(); d[2].slots.find(s => s.slotId === 'meals')!.customAmount = 20; return d }
  const make = (ask: Partial<VariantAsk>, days = guided()) => makeVariant(days, { ...NOTHING, ...ask }, { guides, hotels: [], ships: [], properties: hotels, levels: [] })
  const made = (ask: Partial<VariantAsk>, days = guided()) => { const m = make(ask, days); if (!m.ok) throw new Error(m.error); return m }
  /** Everything but one slot, to show the rest is untouched. */
  const besides = (days: GridDay[], ...slots: string[]) => days.map(d => [d.description, d.slots.filter(s => !slots.includes(s.slotId))])

  it('guide language: the guide where there is one, and the day without one is named', () => {
    const m = made({ guide: 'spanish' })
    expect(m.days.map(ids)).toEqual([['h1', 'es', 'b', 'l'], ['c1', 'en-asw', 'e'], ['r']])
    expect(m.choices).toEqual({ guide: { language: 'Spanish', main: 'English', except: [2] } })
    expect(m.notes.join(' ')).toMatch(/Day 2: no Spanish guide found/)
    expect(besides(m.days, 'guide')).toEqual(besides(guided(), 'guide'))
  })

  it('without restaurants: lunches, dinners and typed amounts go; breakfast and the ship stay', () => {
    const m = made({ restaurants: true }, typed())
    expect(m.days.map(ids)).toEqual([['h1', 'en', 'b'], ['c1', 'en-asw', 'e'], ['r']])
    expect(m.days.every(d => d.slots.every(s => s.customAmount === 0))).toBe(true)
    expect(m.notes.join(' ')).toMatch(/Day 1: the text mentions a meal/)
    expect(removeRestaurants(typed())).toMatchObject({ taken: [1, 3], mentioned: [1] })
    expect(besides(m.days, 'meals')).toEqual(besides(typed(), 'meals'))
  })

  it('together, each does what it does alone', () => {
    const m = made({ hotels: true, guide: 'Spanish', restaurants: true })
    expect(m.days.map(ids)).toEqual([['es', 'b'], ['c1', 'en-asw', 'e'], ['r']])
    expect(variantName(m.choices)).toBe('without hotels, Spanish guide, without restaurants')
  })

  it('refuses what would change nothing, in words', () => {
    const error = (ask: Partial<VariantAsk>, days?: GridDay[]) => { const m = make(ask, days); return m.ok ? null : m.error }
    expect(error({})).toMatch(/Nothing was chosen/)
    expect(error({ guide: 'English' })).toMatch(/already speak English/)
    expect(error({ guide: 'Korean' })).toMatch(/no Korean guide in your rates/)
    expect(error({ guide: 'Dutch' })).toMatch(/No Dutch guide .* cities of this trip/)
    expect(error({ guide: 'Spanish' }, [day(1, { guide: [] })])).toMatch(/no guide in its price/)
    expect(error({ restaurants: true }, [day(1, { meals: [item('b', 'Breakfast', 5)] })])).toMatch(/no restaurant/)
    expect(error({ hotels: true }, [day(1, {})])).toMatch(/no hotel nights/)
  })

  it('what is not as the version says is read from the days, each time they are saved', () => {
    const all: VariantChoices = { ...ES, restaurants: { except: [] } }
    expect(currentChoices(all, guided(), rates)).toEqual({ guide: { language: 'Spanish', main: 'English', except: [1, 2] }, restaurants: { except: [1] } })
    expect(currentChoices(all, guided(), rates, false).guide?.except).toEqual([])
    expect(currentChoices({ hotels: 'without' }, guided(), rates)).toEqual({ hotels: 'without' })
  })

  it('the choices travel in the address', () => {
    const ask = { ...NOTHING, hotels: true, guide: 'Brazilian Portuguese', restaurants: true }
    expect(readVariantAsk(new URL(`http://x${variantAddress('m', ask)}`).searchParams)).toEqual(ask)
    expect(askOf({ hotels: 'without' })).toEqual({ ...NOTHING, hotels: true })
    const deluxe = { ...NOTHING, level: 'deluxe', ship: true }
    expect(readVariantAsk(new URL(`http://x${variantAddress('m', deluxe)}`).searchParams)).toEqual(deluxe)
    expect(askOf({ hotels: { level: 'deluxe', name: 'Deluxe', main: null, except: [] }, ship: { level: 'deluxe', name: 'Deluxe', main: null, except: [] } })).toEqual(deluxe)
  })
})

describe('another level of hotels', () => {
  const hotel = (id: string, name: string, city: string, tier: string, rate: number, over: Partial<RateOption> = {}) =>
    ({ id, name: `${name} ${city} (${tier} | BB)`, city, tier, rateEur: rate, rateNonEur: rate, board_basis: 'BB', single_supp_eur: 0, ...over }) as RateOption
  const ship = (id: string, name: string, tier: string, rate: number, over: object = {}) =>
    ({ id, name: `${name} (3N, Standard)`, tier, rateEur: rate, rateNonEur: rate, category: 'Standard', origin_city: 'Aswan', destination_city: 'Luxor', duration_nights: [3], ...over }) as RateOption
  const all = {
    guides,
    hotels: [
      hotel('c-std', 'Pyramids Park Resort', 'Giza', 'standard', 50), hotel('c-dlx', 'Grand Tahrir Palace', 'Cairo', 'deluxe', 120, { single_supp_eur: 60, single_supp_non_eur: 60 }),
      hotel('l-std', 'Luxor Garden', 'Luxor', 'standard', 40), hotel('l-a', 'Winter Gate', 'Luxor', 'deluxe', 110), hotel('l-b', 'Karnak Bay', 'Luxor', 'deluxe', 100),
      hotel('a-std', 'Aswan View', 'Aswan', 'standard', 45), hotel('a-0', 'Elephantine Rock', 'Aswan', 'deluxe', 0),
    ],
    ships: [ship('s-std', 'MS Amarna Star', 'standard', 90), ship('s-dlx', 'MS Nefer Dawn', 'deluxe', 150), ship('s-4', 'MS Long River', 'deluxe', 140, { duration_nights: [4] }), ship('s-back', 'MS Return', 'deluxe', 130, { origin_city: 'Luxor', destination_city: 'Aswan' })],
  }
  const properties = [...all.hotels, ...all.ships].map(o => ({ id: o.id, name: o.name.replace(/ \(.*/, '').replace(/ (Cairo|Giza|Luxor|Aswan)$/, ''), kind: o.id.startsWith('s-') ? 'ship' as const : 'hotel' as const }))
  const levels = [{ key: 'standard', label: 'Standard' }, { key: 'deluxe', label: 'Deluxe' }, { key: 'luxury', label: 'Luxury' }]
  const night = (slot: string, id: string) => ({ [slot]: [item(id, [...all.hotels, ...all.ships].find(o => o.id === id)!.name, 1)] })
  const nile = () => [
    day(1, { ...night('accommodation', 'c-std'), hotel_services: [item('p', 'Porter', 5), item('c-std__rsupp_view', 'View supplement', 9)], meals: [item('l', 'Lunch', 12)] }, { description: 'Transfer to the Pyramids Park Resort.' }),
    ...[2, 3, 4].map(n => day(n, night('cruise', 's-std'), { city: 'Aswan', description: n === 2 ? 'Check out of Pyramids Park Resort, then board the MS Amarna Star.' : '' })),
    day(5, night('accommodation', 'l-std'), { city: 'Luxor' }),
    day(6, night('accommodation', 'a-std'), { city: 'Aswan' }),
    day(7, { accommodation: [item('k', 'White Desert Camp', 30)] }),
  ]
  const make = (ask: Partial<VariantAsk>, days = nile(), rates = all) => makeVariant(days, { ...NOTHING, ...ask }, { ...rates, properties, levels })
  const made = (...a: Parameters<typeof make>) => { const m = make(...a); if (!m.ok) throw new Error(m.error); return m }

  it('moves where there is one hotel; several, none or no price keep the night and say so', () => {
    const m = made({ level: 'deluxe' })
    expect(m.days.map(ids)).toEqual([['c-dlx', 'c-dlx_supp', 'p', 'l'], ['s-std'], ['s-std'], ['s-std'], ['l-std'], ['a-std'], ['k']])
    expect(m.choices).toEqual({ hotels: { level: 'deluxe', name: 'Deluxe', main: 'Standard', except: [5, 6] } })
    const notes = m.notes.join('\n')
    expect(notes).toMatch(/Day 1: Pyramids Park Resort Giza is now Grand Tahrir Palace Cairo\./)
    expect(notes).toMatch(/Day 5: there are several Deluxe hotels \(Winter Gate Luxor, Karnak Bay Luxor\)/)
    expect(notes).toMatch(/Day 6: no Deluxe hotel found in Aswan with a price/)
    expect(notes).toMatch(/View supplement taken out/)
    expect(notes).toMatch(/The ship is the same/)
  })

  it('the preferred one is taken where there are several; the same hotel before any other', () => {
    const starred = { ...all, hotels: all.hotels.map(h => (h.id === 'l-b' ? { ...h, starred: true } : h)) }
    expect(ids(made({ level: 'deluxe' }, nile(), starred).days[4])).toEqual(['l-b'])
    const both = { ...starred, hotels: [...starred.hotels, hotel('l-same', 'Luxor Garden', 'Luxor', 'deluxe', 70)] }
    expect(ids(made({ level: 'deluxe' }, nile(), both).days[4])).toEqual(['l-same'])
  })

  it('another board is said, for the meals', () => {
    const hb = { ...all, hotels: all.hotels.map(h => (h.id === 'c-dlx' ? { ...h, board_basis: 'HB' } : h)) }
    expect(made({ level: 'deluxe' }, nile(), hb).notes.join(' ')).toMatch(/Day 1: the board is HB, not BB/)
  })

  it('the ship only when asked, and only one with the same sailing', () => {
    const m = made({ level: 'deluxe', ship: true })
    expect(m.days.slice(1, 4).map(ids)).toEqual([['s-dlx'], ['s-dlx'], ['s-dlx']])
    expect(variantName(m.choices)).toBe('Deluxe hotels, Deluxe ship')
    // Both names on one day, each with its own.
    expect(m.days[1].description).toBe('Check out of Grand Tahrir Palace, then board the MS Nefer Dawn.')
    expect(m.days[0].description).toBe('Transfer to the Grand Tahrir Palace.')
    const cruise = made({ level: 'deluxe', ship: true }, nile().slice(1, 4))
    expect(cruise.choices).toEqual({ ship: { level: 'deluxe', name: 'Deluxe', main: 'Standard', except: [] } })
  })

  it('refuses a level no night can have', () => {
    const error = (...a: Parameters<typeof make>) => { const m = make(...a); return m.ok ? null : m.error }
    expect(error({ level: 'luxury' })).toMatch(/No Luxury hotel in your rates/)
    expect(error({ level: 'standard' })).toMatch(/already Standard/)
    expect(error({ level: 'gone' })).toMatch(/no longer in your settings/)
    expect(error({ level: 'deluxe' }, nile().slice(1, 4))).toMatch(/no hotel nights/)
  })

  it('is checked again at each save: staff agree to each night, and one at least must be at the level', () => {
    const { days, choices } = made({ level: 'deluxe' })
    const now = currentChoices(choices, days, all)
    expect(notAsNamed(now)).toEqual([{ what: 'hotels', days: [5, 6], text: 'Days 5–6: the hotel is not Deluxe.' }])
    expect(levelMissing(now, days)).toBeNull()
    expect(levelMissing(currentChoices(choices, nile(), all), nile())).toMatch(/No night is at a Deluxe hotel/)
    const chosen = days.map(d => (d.dayNumber === 5 ? day(5, night('accommodation', 'l-a')) : d))
    expect(notAsNamed(currentChoices(choices, chosen, all))[0].days).toEqual([6])
  })

  it('a night at another tier than the trip’s is priced from the rates, with the guide’s bed', () => {
    const lists = { accommodation: [], accommodation_other_tiers: [hotel('h', 'Old Post', 'Luxor', 'standard', 55, { guide_rate_eur: 18 }), hotel('z', 'No Price', 'Luxor', 'standard', 0)] }
    const r = repriceGridDays([day(1, { accommodation: [item('h', 'Old Post', 50)] }), day(2, { accommodation: [item('z', 'No Price', 33)] })], lists)
    expect(r.days.map(d => d.slots[0].selectedItems[0].rateEur)).toEqual([55, 33])
    expect(r.kept.map(k => k.dayNumber)).toEqual([2])
    expect(buildGuideRateIndex(lists).get('h')).toBe(18)
  })

  it('what staff and the customer read', () => {
    const deluxe: VariantChoices = { hotels: { level: 'deluxe', name: 'Deluxe', main: 'Standard', except: [6] } }
    expect(variantLabels([null, deluxe, { hotels: 'without' }, ES])).toEqual([
      'Standard hotels, English guide', 'Deluxe hotels, English guide', 'Without hotels, English guide', 'Standard hotels, Spanish guide'])
    expect(variantNotes(deluxe).map(n => n.text)).toEqual(['Your hotels are Deluxe, except on the night of day 6.'])
    expect(variantNotes({ hotels: { ...(deluxe.hotels as object), except: [] } })).toEqual([])
    expect(readVariantChoices(JSON.parse(JSON.stringify(deluxe)))).toEqual(deluxe)
    expect(variantKey(deluxe)).not.toBe(variantKey({ hotels: 'without' }))
    expect(mainTripName(variantTripName('Nile', deluxe), deluxe)).toBe('Nile')
    const nights = [{ dayNumber: 1, overnightCity: 'Cairo' }] as unknown as Parameters<typeof coverIncluded>[0]
    const lines = [{ dayNumber: 1, type: 'accommodation', kind: 'accommodation', name: 'H' }] as unknown as StoryService[]
    expect(coverIncluded(nights, lines, [], [], null, variantNightsNote(deluxe))[0].text).toBe('1 night as set out day by day. Your hotels are Deluxe, except on the night of day 6.')
  })
})

describe('what each version is called', () => {
  it('only what differs somewhere is named, and the main quote too', () => {
    expect(variantLabels([null, { hotels: 'without' }])).toEqual(['With hotels', 'Without hotels'])
    expect(variantLabels([null, ES, { hotels: 'without' }])).toEqual(['With hotels, English guide', 'With hotels, Spanish guide', 'Without hotels, English guide'])
    expect(variantLabels([null, { restaurants: { except: [] } }])).toEqual(['With restaurants', 'Without restaurants'])
  })
  it('the name goes on and comes off; another trip keeps its own brackets', () => {
    expect(mainTripName(variantTripName('Nile', ES), ES)).toBe('Nile')
    expect(mainTripName('Nile (Spanish guide)', null)).toBe('Nile (Spanish guide)')
    // The names 514 gave.
    expect(mainTripName('Nile (without hotels)', { hotels: 'without' })).toBe('Nile')
  })
  it('the customer is told what is left out, and on which days it is not so', () => {
    expect(variantNotes(null)).toEqual([])
    expect(variantNotes(ES)).toEqual([])
    expect(variantNotes({ guide: { ...ES.guide, except: [2, 5] }, restaurants: { except: [3] } }).map(n => n.text)).toEqual([
      'Lunches and dinners in restaurants are not included, except on day 3.',
      'Your guide speaks Spanish, except on days 2 and 5.',
    ])
    expect(coverNotIncluded([], null, variantNotes({ restaurants: {} }))[0].heading).toBe('Restaurants')
  })
  it('anything else in the stored choices is dropped', () => {
    expect(readVariantChoices({ hotels: 'other', guide: { language: ' ' }, x: 1 })).toBeNull()
    expect(readVariantChoices({ guide: { language: 'Spanish', except: [2, 'x', 2, -1] } })).toEqual({ guide: { language: 'Spanish', main: null, except: [2] } })
  })
  it('the same offer has the same key, whatever its exceptions', () => {
    expect(variantKey({ guide: { language: 'SPANISH', main: null, except: [1] } })).toBe(variantKey(ES))
    expect(variantKey({ ...ES, hotels: 'without' })).not.toBe(variantKey(ES))
  })
})

describe('the same trip on another date', () => {
  const MAR12: VariantChoices = { dates: { start: '2027-03-12', main: '2027-03-05' } }
  const make = (ask: Partial<VariantAsk>, mainStart: string | null = '2027-03-05') =>
    makeVariant([day(1, { guide: [item('en', 'English (egyptologist)', 50)] })], { ...NOTHING, ...ask }, { guides, hotels: [], ships: [], properties: hotels, levels: [] }, mainStart)

  it('the date alone is a version; its lines are left as they were priced for it', () => {
    const m = make({ start: '2027-03-12' })
    if (!m.ok) throw new Error(m.error)
    expect(m.choices).toEqual(MAR12)
    expect(m.days.map(ids)).toEqual([['en']])
    expect(m.notes.join(' ')).toMatch(/starts on 12 March 2027: every line is at that date's rates/)
    const both = make({ start: '2027-03-12', guide: 'Spanish' })
    expect(both.ok && variantName(both.choices)).toBe('Spanish guide, starting 12 March 2027')
  })
  it('the same date as the main quote is not a version', () => {
    const m = make({ start: '2027-03-05' })
    expect(!m.ok && m.error).toMatch(/already starts on 5 March 2027/)
  })
  it('the date travels in the address, and a bad one is dropped', () => {
    const ask = { ...NOTHING, start: '2027-03-12', guide: 'Spanish' }
    expect(readVariantAsk(new URL(`http://x${variantAddress('m', ask)}`).searchParams)).toEqual(ask)
    expect(readVariantAsk(new URLSearchParams('start=12/03/2027')).start).toBeNull()
    expect(askOf(MAR12)).toEqual({ ...NOTHING, start: '2027-03-12' })
  })
  it('each price says when it starts, the main quote too', () => {
    expect(variantLabels([null, MAR12])).toEqual(['Starts 5 March 2027', 'Starts 12 March 2027'])
    expect(variantLabels([null, { ...MAR12, hotels: 'without' }, ES])).toEqual([
      'With hotels, English guide, starts 5 March 2027',
      'Without hotels, English guide, starts 12 March 2027',
      'With hotels, Spanish guide, starts 5 March 2027',
    ])
  })
  it('the date is read from the trip at each save', () => {
    expect(withStart(MAR12, '2027-03-19', '2027-03-05')).toEqual({ dates: { start: '2027-03-19', main: '2027-03-05' } })
    expect(withStart(ES, '2027-03-19', '2027-03-05')).toEqual({ ...ES, dates: { start: '2027-03-19', main: '2027-03-05' } })
    expect(withStart({ ...ES, ...MAR12 }, '2027-03-05', '2027-03-05')).toEqual(ES)
    expect(withStart(MAR12, '2027-03-05', '2027-03-05')).toBeNull()
    expect(withStart(MAR12, null, '2027-03-05')).toBe(MAR12)
    // A main quote with no date has nothing to compare with.
    expect(withStart(ES, '2027-03-19', null)).toBe(ES)
  })
  it('stored and named: the trip name leaves the date out, so it may change', () => {
    expect(readVariantChoices({ dates: { start: '2027-03-12', main: '2027-03-05' } })).toEqual(MAR12)
    expect(readVariantChoices({ dates: { start: '2027-13-40' } })).toBeNull()
    expect(variantKey(MAR12)).not.toBe(variantKey({ dates: { start: '2027-03-19', main: '2027-03-05' } }))
    expect(variantTripName('Nile', MAR12)).toBe('Nile (another date)')
    expect(mainTripName('Nile (Spanish guide)', { ...ES, dates: { start: '2027-04-01', main: null } })).toBe('Nile')
    expect(mainTripName(variantTripName('Nile', MAR12), { dates: { start: '2027-03-19', main: null } })).toBe('Nile')
  })
})

describe('a line the version shares keeps the main quote’s price', () => {
  const mainDays = [{ id: 'x1', day_number: 1 }]
  const saved = (slot: string, rate_id: string, unit_cost: number, over: object = {}) =>
    ({ id: `s-${rate_id}`, itinerary_day_id: 'x1', service_type: 'guide', service_name: rate_id, quantity: 1, total_cost: unit_cost, unit_cost, rate_id, description: `[pricing-grid:${slot}] ${rate_id}`, ...over })
  const lines = readMainLines(mainDays, [
    saved('entrance_fees', 'e', 9, { supplier_currency: 'EGP', supplier_cost_original: 450, exchange_rate_used: 0.02 }),
    saved('guide', 'en', 50), saved('accommodation', 'h1', 80),
    saved('route', 'ignored', 40, { rate_id: null, description: '[pricing-grid:route] Car |rate_id:r__van' }),
    { ...saved('x', 'g', 22), rate_id: null, service_name: 'Throughout Guide — bed (Hotel)', description: '[pricing-grid:throughout_guide] bed' },
  ], 2)
  const today = [day(1, { entrance_fees: [item('e', 'Philae', 11)], guide: [item('es', 'Spanish', 70)], route: [item('r__van', 'Car', 44)] }, { ownHotel: { rateId: 'h1' } }), day(2, { entrance_fees: [item('e', 'Philae', 11)] })]

  it('the same day, slot and rate only; what was changed is at today’s rate', () => {
    expect(holdMainPrices(today, lines).map(d => d.slots.map(s => s.selectedItems[0].rateEur))).toEqual([[9, 70, 40], [11]])
    expect(lines.get('1|entrance_fees|e')?.supplier).toEqual({ supplier_currency: 'EGP', supplier_cost_original: 450, exchange_rate_used: 0.02 })
    expect(lines.get('1|guide|en')?.supplier).toBeNull()
  })
  it('the travelling guide’s bed too, while the night is the same', () => {
    const extras = { extras: [{ dayNumber: 1, kind: 'bed' as const, label: 'Throughout Guide — bed (own-hotel night)', amountEur: 25 }], unpricedBedDays: [], totalEur: 25 }
    expect(holdGuideExtras(extras, today, lines).totalEur).toBe(22)
    expect(holdGuideExtras(extras, [{ ...today[0], ownHotel: { rateId: 'other' } }], lines).totalEur).toBe(25)
  })
})

describe('the group', () => {
  const main = { id: 'm', quote_number: 'Q-1', status: 'sent', selling_price: 1000, price_per_person: 500, currency: 'EUR', num_travelers: 2, tier: 'standard', itinerary_id: 'i', valid_until: '2027-01-01', itineraries: { start_date: '2027-02-01', end_date: '2027-02-05' } }
  const version = (id: string, choices: VariantChoices, over: object = {}) =>
    ({ ...main, id, quote_number: id, status: 'draft', created_at: id, main_fingerprint: toGroup(main, []).fingerprint, variant_of: 'm', variant_choices: choices, ...over })
  const w = version('w', { hotels: 'without' })
  it('out of date when the price or the dates change, not when the validity does', () => {
    const stale = (m: object) => toGroup({ ...main, ...m }, [w, version('x', ES, { status: 'expired' })]).variants.map(v => v.outOfDate)
    expect(stale({})).toEqual([false, false])
    expect(stale({ valid_until: '2027-03-01' })).toEqual([false, false])
    expect(stale({ selling_price: 1100 })).toEqual([true, false])
    expect(stale({ itineraries: { ...main.itineraries, start_date: '2027-02-02' } })).toEqual([true, false])
    expect(toGroup(main, [w]).main.start).toBe('2027-02-01')
  })
  it('only an open customer quote can have one', () => {
    expect(toGroup(main, []).canMake).toBe(true)
    expect(toGroup({ ...main, status: 'accepted' }, []).canMake).toBe(false)
    expect(toGroup({ ...main, itineraries: { partner_id: 'p' } }, []).canMake).toBe(false)
    expect(toGroup(main, [version('x', ES, { status: 'accepted' })]).canMake).toBe(false)
  })
  it('a closed version gives up its place; three open ones are full', () => {
    const r = { restaurants: { except: [] } }
    const full = toGroup(main, [w, version('x', ES), version('y', r)])
    expect([full.hasRoom, placesToFree(full, null), placesToFree(full, full.variants[1])]).toEqual([false, null, []])
    const one = toGroup(main, [w, version('x', ES, { status: 'rejected' }), version('y', r)])
    expect([one.hasRoom, placesToFree(one, null), placesToFree(one, one.variants[1])]).toEqual([true, ['x'], ['x']])
    expect(placesToFree(toGroup(main, [w]), null)).toEqual([])
  })
  it('the dashboard waits for one answer', () => {
    const row = (id: string, variant_of: string | null) => ({ id, variant_of, status: 'sent', sent_at: null, valid_until: null })
    const waiting = (...rows: object[]) => summariseQuotes(rows as never, new Date('2026-12-07') as never).awaitingCount
    expect(waiting(row('w', 'm'), row('m', null), row('x', 'm'))).toBe(1)
    expect(waiting(row('w', 'm'), row('x', 'm'))).toBe(1)
    expect(waiting(row('w', 'm'), row('n', null))).toBe(2)
  })
})

// ---------- Against a small in-memory database ----------
type Row = Record<string, unknown>
let tables: Record<string, Row[]>
let refuse: string | null
const db = {
  from(name: string) {
    let patch: Row | null = null
    const keep: Array<(r: Row) => boolean> = []
    const run = () => {
      if (patch && refuse && name === 'b2c_quotes' && patch.status === 'accepted') return { data: null, error: { message: refuse } }
      const found = (tables[name] ??= []).filter(r => keep.every(f => f(r)))
      if (patch) found.forEach(r => Object.assign(r, patch))
      return { data: found, error: null }
    }
    const one = async () => { const r = run(); return { data: r.data?.[0] ?? null, error: r.error } }
    const q: Record<string, unknown> = {
      select: () => q, order: () => q, limit: () => q,
      update: (p: Row) => ((patch = p), q),
      eq: (c: string, v: unknown) => (keep.push(r => r[c] === v), q),
      neq: (c: string, v: unknown) => (keep.push(r => r[c] !== v), q),
      in: (c: string, v: unknown[]) => (keep.push(r => v.includes(r[c])), q),
      is: (c: string, v: unknown) => (keep.push(r => (r[c] ?? null) === v), q),
      single: one, maybeSingle: one,
      then: (ok: (r: unknown) => unknown, no?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, no),
    }
    return q
  },
} as never

beforeEach(() => {
  refuse = null
  const q = { tenant_id: 't', selling_price: 10, currency: 'EUR', num_travelers: 2, tier: 'standard' }
  tables = {
    b2c_quotes: [
      { ...q, id: 'm', quote_number: 'Q-1', status: 'accepted', itinerary_id: 'im', variant_of: null },
      { ...q, id: 'w', quote_number: 'Q-2', status: 'sent', itinerary_id: 'iw', variant_of: 'm', variant_choices: { hotels: 'without' } },
      { ...q, id: 'x', quote_number: 'Q-3', status: 'sent', itinerary_id: 'ix', variant_of: 'm', variant_choices: ES },
    ],
    quote_links: [{ id: 'l', tenant_id: 't', quote_id: 'w' }],
    bookings: [{ id: 'b', tenant_id: 't', booking_number: 'B-1', itinerary_id: 'im', status: 'confirmed' }],
    itineraries: ['im', 'iw', 'ix'].map(id => ({ id, tenant_id: 't' })),
  }
})

describe('one sale, one booking', () => {
  it("finds the other version's booking, and not its own or a cancelled one", async () => {
    expect(await otherVersionBooking(db, 't', 'iw')).toMatchObject({ booking_number: 'B-1' })
    expect(await otherVersionBooking(db, 't', 'im')).toBeNull()
    expect(await otherVersionBooking(db, 't', 'ix')).toMatchObject({ booking_number: 'B-1' })
    tables.bookings[0].itinerary_id = 'ix'
    expect(await otherVersionBooking(db, 't', 'iw')).toMatchObject({ booking_number: 'B-1' })
    tables.bookings[0].status = 'cancelled'
    expect(await otherVersionBooking(db, 't', 'iw')).toBeNull()
  })

  it('a refused acceptance tells the customer and leaves the link unanswered', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    refuse = 'Quote Q-1 is already accepted'
    const { acceptQuote } = await import('@/lib/quotes/quote-page-actions')
    const link = { ...tables.quote_links[0], expires_at: '2099-01-01', price_fingerprint: null } as never
    const r = await acceptQuote(db, link, 'Ana')
    expect(r).toMatchObject({ ok: false, status: 409, error: expect.stringContaining('another version') })
    expect(tables.quote_links[0].accepted_at ?? null).toBeNull()
  })
})

describe('several prices in one message', () => {
  const quoteRow = (id: string, over: Row) => ({
    tenant_id: 't', id, status: 'draft', num_travelers: 2, tier: 'standard', currency: 'EUR', total_cost: 800, margin_percent: 25, services_snapshot: null,
    clients: { full_name: 'Ana', email: 'ana@example.com', phone: '+447700900000' }, ...over,
  })
  beforeEach(() => {
    vi.stubEnv('RESEND_API_KEY', 'test')
    sent.email.length = 0
    sent.whatsapp.length = 0
    const main = quoteRow('m', { quote_number: 'Q-1', selling_price: 1000, price_per_person: 500, variant_of: null, itinerary_id: 'im', itineraries: { trip_name: 'Nile' } })
    // The prices are read from each version's own trip (lib/quotes/quote-prices).
    tables.itineraries = ['im', 'iw', 'ix'].map(id => ({ id, tenant_id: 't' }))
    tables.b2c_quotes = [main, quoteRow('w', {
      quote_number: 'Q-2', selling_price: 750, price_per_person: 375, total_cost: 600, variant_of: 'm', variant_choices: { hotels: 'without' }, itinerary_id: 'iw', main_fingerprint: toGroup(main, []).fingerprint,
      itineraries: { trip_name: 'Nile (without hotels)', own_hotels: [{ day: 1, rate_id: null, city: 'Giza' }] },
    }), quoteRow('x', {
      quote_number: 'Q-3', selling_price: 1100, price_per_person: 550, total_cost: 880, variant_of: 'm', itinerary_id: 'ix', main_fingerprint: toGroup(main, []).fingerprint,
      variant_choices: { guide: { language: 'Spanish', main: 'English', except: [2] } }, itineraries: { trip_name: 'Nile (Spanish guide)' },
    })]
  })
  const input = (over: Row = {}) => ({ tenantId: 't', type: 'b2c', id: 'm', parts: 'page', withVersions: ['w'], allowIncomplete: false, appBase: 'https://app.test', ...over }) as never
  const load = () => import('@/lib/quotes/send-quote')

  it('both prices, with hotels first, one link on WhatsApp, and both quotes are marked sent', async () => {
    const { sendQuoteEmail, sendQuoteWhatsApp } = await load()
    expect((await sendQuoteEmail(db, input())).json).toMatchObject({ success: true })
    expect((await sendQuoteWhatsApp(db, input())).json).toMatchObject({ success: true })
    for (const text of [sent.email[0], sent.whatsapp[0]]) {
      for (const x of ['1,000', '/q/token-m', '750']) expect(text).toContain(x)
      expect(text.indexOf('1,000')).toBeLessThan(text.indexOf('750'))
      expect(text).toContain('Pick-up from your hotel in Giza')
    }
    expect(sent.email[0]).toContain('/q/token-w')
    expect(sent.whatsapp[0].match(/\/q\/token-/g)).toHaveLength(1)
    expect(sent.whatsapp[0]).toContain('compare the 2 versions on one page')
    expect(sent.whatsapp[0]).toContain('WITH HOTELS: ')
    expect(sent.whatsapp[0]).not.toContain('GUIDE')
    expect(tables.b2c_quotes.map(q => q.status)).toEqual(['sent', 'sent', 'draft'])
  })

  it('the email can be seen first: the same one, with nothing sent and no link made', async () => {
    const { sendQuoteEmail } = await load()
    const wording = { opening: 'Good morning Ana,' }
    const seen = await sendQuoteEmail(db, input({ preview: true, parts: 'both', wording }))
    const [mail] = seen.json.preview as Array<{ to: string; html: string; attachments: string[] }>
    expect(mail).toMatchObject({ to: 'ana@example.com', attachments: ['Q-1.pdf'] })
    expect(mail.html).toContain('Good morning Ana,')
    expect(mail.html).not.toContain('token-')
    expect(sent.email).toEqual([])
    expect(tables.b2c_quotes.map(q => q.status)).toEqual(['draft', 'draft', 'draft'])
    await sendQuoteEmail(db, input({ wording }))
    const page = await sendQuoteEmail(db, input({ preview: true, wording }))
    expect((page.json.preview as Array<{ html: string }>)[0].html.replace(/\/q\/preview/g, '/q/')).toBe(sent.email[0].replace(/\/q\/token-\w/g, '/q/'))
  })

  it('three prices, each named apart from the others, with what to know about it', async () => {
    const { sendQuoteEmail, sendQuoteWhatsApp } = await load()
    await sendQuoteEmail(db, input({ withVersions: ['x', 'w'] }))
    await sendQuoteWhatsApp(db, input({ withVersions: ['x', 'w'] }))
    const [mail, chat] = [sent.email[0], sent.whatsapp[0]]
    for (const name of ['With hotels, English guide', 'Without hotels, English guide', 'With hotels, Spanish guide']) {
      expect(mail).toContain(name)
      expect(chat).toContain(name.toUpperCase())
    }
    for (const text of [mail, chat]) {
      expect(text).toContain('/q/token-m')
      expect(text).toContain('Your guide speaks Spanish, except on day 2.')
      expect(text.replace(/<!-- -->/g, '')).toContain('one of these 3 prices')
    }
    expect(tables.b2c_quotes.map(q => q.status)).toEqual(['sent', 'sent', 'sent'])
  })

  it('a page opened before there were several is asked to reload', () => {
    expect(otherVersionIds({ both_prices: true })).toBeNull()
    expect(otherVersionIds({})).toEqual([])
    expect(otherVersionIds({ with_versions: ['a', 1] })).toEqual(['a'])
  })

  it('one price alone stays as it was, and the version alone says hotels are not included', async () => {
    const { sendQuoteWhatsApp } = await load()
    await sendQuoteWhatsApp(db, input({ withVersions: [] }))
    expect(sent.whatsapp[0]).toContain('TOTAL PRICE')
    expect(sent.whatsapp[0]).not.toMatch(/without hotels|not included/i)
    expect(tables.b2c_quotes[1].status).toBe('draft')
    await sendQuoteWhatsApp(db, input({ withVersions: [], id: 'w' }))
    expect(sent.whatsapp[1]).toContain('Hotels are not included')
  })

  it('sends nothing when the version is out of date, closed, or would go as a PDF only', async () => {
    const { sendQuoteEmail } = await load()
    expect((await sendQuoteEmail(db, input({ parts: 'pdf' }))).status).toBe(400)
    expect((await sendQuoteEmail(db, input({ withVersions: ['w', 'not-one-of-them'] }))).status).toBe(409)
    tables.b2c_quotes[1].main_fingerprint = 'old'
    expect((await sendQuoteEmail(db, input({ withVersions: ['x', 'w'] }))).status).toBe(409)
    expect((await sendQuoteEmail(db, input())).status).toBe(409)
    tables.b2c_quotes[1].status = 'expired'
    expect((await sendQuoteEmail(db, input())).status).toBe(409)
    expect(sent.email).toEqual([])
    expect(tables.b2c_quotes[0].status).toBe('draft')
  })
})

describe('switching between the versions on the customer page', () => {
  const NOW = new Date('2026-12-08T12:00:00Z')
  const row = (id: string, over: Row = {}): Row => ({
    tenant_id: 't', id, client_id: 'c', status: 'sent', num_travelers: 2, tier: 'standard', currency: 'EUR', selling_price: 1000, price_per_person: 500,
    created_at: id, variant_of: null, itinerary_id: `i${id}`, itineraries: {}, ...over,
  })
  const set = (over: Record<string, Row> = {}) => {
    const main = row('m', over.m)
    const main_fingerprint = toGroup(main, []).fingerprint
    const quotes = [
      main,
      row('w', { selling_price: 750, price_per_person: 375, variant_of: 'm', variant_choices: { hotels: 'without' }, main_fingerprint, ...over.w }),
      row('x', { selling_price: 1100, price_per_person: 550, variant_of: 'm', variant_choices: ES, main_fingerprint, ...over.x }),
    ]
    tables.b2c_quotes = quotes
    tables.quote_links = quotes.map(q => ({
      tenant_id: 't', id: `l${q.id}`, quote_id: q.id, token: `token-${q.id}`, hide_price: false, revoked_at: null, expires_at: '2027-03-01', price_fingerprint: priceFingerprint(q),
    }))
  }
  const load = async (id: string) => {
    const { loadVersionSwitch } = await import('@/lib/quotes/version-switch')
    return loadVersionSwitch(db, 't', id, NOW)
  }
  const tokens = async (id: string) => (await load(id)).options.map(o => o.token)

  it('lists every version sent, from any of them, and marks the one they are on', async () => {
    set()
    expect((await load('w')).options).toEqual([
      { token: 'token-m', label: 'With hotels, English guide', total: 1000, perPerson: 500, currency: 'EUR', current: false },
      { token: 'token-w', label: 'Without hotels, English guide', total: 750, perPerson: 375, currency: 'EUR', current: true },
      { token: 'token-x', label: 'With hotels, Spanish guide', total: 1100, perPerson: 550, currency: 'EUR', current: false },
    ])
  })

  it('never shows a draft, even one with a link, but keeps the page they were handed', async () => {
    set({ w: { status: 'draft' } })
    expect(await tokens('m')).toEqual(['token-m', 'token-x'])
    expect(await tokens('w')).toEqual(['token-m', 'token-w', 'token-x'])
    set({ w: { status: 'draft' }, x: { status: 'draft' } })
    expect(await tokens('m')).toEqual([])
  })

  it('leaves out what cannot be accepted: no link, revoked, re-priced, past its date, out of date, another client, declined', async () => {
    const only = ['token-m', 'token-x']
    set(); tables.quote_links.splice(1, 1)
    expect(await tokens('m')).toEqual(only)
    set(); tables.quote_links[1].revoked_at = '2026-12-01'
    expect(await tokens('m')).toEqual(only)
    set(); tables.quote_links[1].hide_price = true
    expect(await tokens('m')).toEqual(only)
    set(); tables.b2c_quotes[1].selling_price = 760
    expect(await tokens('m')).toEqual(only)
    for (const w of [{ valid_until: '2026-12-01' }, { main_fingerprint: 'old' }, { client_id: 'someone-else' }, { status: 'rejected' }, { status: 'expired' }] as Row[]) {
      set({ w })
      expect(await tokens('m')).toEqual(only)
    }
  })

  it('on a version they declined, the others are still offered', async () => {
    set({ w: { status: 'rejected' } })
    expect((await load('w')).options.map(o => [o.label, o.current])).toEqual([['With hotels, English guide', false], ['With hotels, Spanish guide', false]])
  })

  it('once one is accepted there is nothing to choose, and the closed ones point to it', async () => {
    set({ m: { status: 'expired' }, w: { status: 'accepted' }, x: { status: 'expired' } })
    expect(await load('m')).toEqual({ options: [], acceptedToken: 'token-w' })
    expect(await load('w')).toEqual({ options: [], acceptedToken: null })
  })

  it('a quote with no other version has no switch', async () => {
    set(); tables.b2c_quotes.splice(1)
    expect(await load('m')).toEqual({ options: [], acceptedToken: null })
  })

  it('the messages of the versions they were given read as one conversation', async () => {
    const { versionThreads } = await import('@/lib/quotes/version-switch')
    set({ x: { status: 'draft' } })
    expect(await versionThreads(db, 't', 'w', 'iw')).toEqual(['iw', 'im'])
    set({ w: { client_id: 'someone-else' } })
    expect(await versionThreads(db, 't', 'm', 'im')).toEqual(['im', 'ix'])
  })
})
