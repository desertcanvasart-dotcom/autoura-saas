// ============================================
// From a read hotel sheet to the rates it would change
// ============================================
// A hotel rate holds one price per date, so one room with one meal plan is
// saved per hotel, and the person says which (owner, 2026-12-07). Each printed
// hotel is linked to a saved rate or added as a new one. Pure, so the screen
// only draws it.

import { isRealIsoDate } from '@/lib/rates/calendar-date'
import { cityMatch, zonesOfCity, type CityZone } from '@/lib/rates/city-zones'
import { seasonsForRow } from '@/lib/rates/rate-seasons'
import { datedOffers, matchName, type CruiseSheet, type OfferAnswers, type SheetLine, type SheetPeriod } from './cruise-sheet'
import { shift, type AcceptedPeriod } from './merge-periods'
import { otherCurrency, planPeriods, type PlannedCore } from './plan-core'
import { ENGLISH, type Words } from '@/lib/i18n/core'

/** Units and times are the cruise ones: a room is a cabin, a stay a cruise. */
export interface HotelLine extends Omit<SheetLine, 'ship' | 'cabin' | 'nights'> {
  hotel: string
  city: string
  room: string
  /** A board_basis key; '' = the sheet does not say. */
  board: string
  /** For a price of the whole stay. */
  nights: number | null
  /** Where on the document the row stands. */
  where: string
}

export interface HotelPeriod extends SheetPeriod {
  /** The last day printed is the day of departure, not a night. */
  departs: boolean
  /** The number of days printed for the season; null = not printed. */
  daysPrinted: number | null
  /** The person says the dates are right although the number differs. */
  datesConfirmed: boolean
}

export interface HotelSheet extends Omit<CruiseSheet, 'periods' | 'lines' | 'sailings'> {
  periods: HotelPeriod[]
  lines: HotelLine[]
}

export interface SavedHotel {
  id: string
  property_name: string | null
  city: string | null
  board_basis: string | null
  tier: string | null
  rate_currency?: string | null
  updated_at: string
  supplier_id: string | null
  is_active: boolean | null
  seasons?: unknown
}

export interface HotelLink {
  /** The saved rate these prices go to; '' = none chosen. */
  rateId: string
  isNew: boolean
  /** RoomChoice.key; '' = not chosen yet. */
  room: string
  /** The meals in the chosen price. */
  board: string
  /** For a hotel that is not in the rates yet. */
  name: string
  city: string
  zone: string
  tier: string
}

export interface RoomChoice {
  key: string
  room: string
  board: string
  /** Indexes in sheet.lines: one, or one per passport group. */
  lines: number[]
}

type Dates = { from: string; to: string }
/** Days from the first to the last, both counted; 0 when they are not dates. */
export const daysIn = (r: Dates) =>
  isRealIsoDate(r.from) && isRealIsoDate(r.to) && r.to >= r.from ? Math.round((Date.parse(r.to) - Date.parse(r.from)) / 86_400_000) + 1 : 0

/** A printed number of days that the dates, as printed, do not add up to:
 *  usually a date range read into the wrong season. Counted with or without
 *  the last day of each range. */
export function wrongDays(p: Pick<HotelPeriod, 'ranges' | 'daysPrinted'>, { t }: Words = ENGLISH): string | null {
  const counted = p.ranges.reduce((n, r) => n + daysIn(r), 0)
  if (!p.daysPrinted || !counted || p.daysPrinted === counted || p.daysPrinted === counted - p.ranges.length) return null
  return t('The sheet says {printed} days, and these dates are {counted}.', { printed: p.daysPrinted, counted })
}

/** The periods by their nights: without the day of departure. */
export const nightPeriods = (periods: HotelPeriod[]): HotelPeriod[] =>
  periods.map(p => (p.departs ? { ...p, ranges: p.ranges.map(r => (daysIn(r) > 1 ? { ...r, to: shift(r.to, -1) } : r)) } : p))

export const hotelsOn = (sheet: Pick<HotelSheet, 'lines'>) => [...new Set(sheet.lines.map(l => l.hotel))]

/** What can be saved for a hotel: each room with each meal plan it is sold with. */
export function roomsOf(sheet: Pick<HotelSheet, 'lines'>, hotel: string): RoomChoice[] {
  const out = new Map<string, RoomChoice>()
  sheet.lines.forEach((l, i) => {
    if (l.hotel !== hotel) return
    const key = `${l.room}|${l.board}`
    const known = out.get(key)
    if (known) known.lines.push(i)
    else out.set(key, { key, room: l.room, board: l.board, lines: [i] })
  })
  return [...out.values()]
}

const HOTEL_WORDS = ['hotel', 'hotels', 'resort', 'resorts', 'spa', 'the', 'and', 'by', 'el', 'al']
export const hotelName = (r: SavedHotel) => (r.property_name ?? '').trim()

/** How a printed hotel starts out: linked when one saved rate fits, and its
 *  room chosen only when there is no choice. */
export function startingHotelLink(sheet: HotelSheet, hotel: string, rates: SavedHotel[], cities: string[]): HotelLink {
  const printedCity = sheet.lines.find(l => l.hotel === hotel && l.city)?.city ?? ''
  const active = rates.filter(r => r.is_active !== false)
  const name = matchName(hotel, [...new Set(active.map(hotelName))], HOTEL_WORDS)
  // A saved hotel's own city in either name does not make it another hotel:
  // "Nile Palace Luxor" is the Nile Palace saved in Luxor, not one in Cairo.
  const own = name ? active.filter(r => hotelName(r) === name)
    : active.filter(r => matchName(hotel, [hotelName(r)], [...HOTEL_WORDS, ...cityMatch(r.city).split(/\s+/)]))
  const rooms = roomsOf(sheet, hotel)
  return {
    rateId: own.length === 1 ? own[0].id : '', isNew: false,
    room: rooms.length === 1 ? rooms[0].key : '', board: rooms.length === 1 ? rooms[0].board : '',
    name: hotel, city: cities.find(c => cityMatch(c) === cityMatch(printedCity)) ?? '', zone: '', tier: '',
  }
}

export interface PlannedHotel extends PlannedCore {
  /** As printed on the sheet. */
  hotel: string
  rate: SavedHotel | null
  link: HotelLink
  room: string
  name: string
  city: string
}

/** A rate from before meal plans were chosen shows, and prices, as breakfast. */
export const boardOf = (r: Pick<SavedHotel, 'board_basis'>) => (r.board_basis ?? '').trim().toLowerCase() || 'bb'

export function planHotels(args: {
  sheet: HotelSheet
  links: Record<string, HotelLink>
  rates: SavedHotel[]
  zones: CityZone[]
  answers: OfferAnswers
  companyCurrency: string
  boardLabel: (key: string) => string
  words?: Words
}): PlannedHotel[] {
  const words = args.words ?? ENGLISH
  const { t } = words
  const { sheet, links, answers } = args
  const periods = nightPeriods(sheet.periods)
  const out: PlannedHotel[] = []
  for (const hotel of hotelsOn(sheet)) {
    const link = links[hotel]
    const room = link && roomsOf(sheet, hotel).find(r => r.key === link.room)
    const rate = link?.isNew ? null : args.rates.find(r => r.id === link?.rateId) ?? null
    if (!room || (!link.isNew && !rate)) continue
    const offers = datedOffers(periods, room.lines.map(i => sheet.lines[i]), l => l.nights, answers, 'hotel', words)
    if (!offers.length) continue
    const priced = new Set(room.lines.flatMap(i => sheet.lines[i].prices.map(p => p.period)))
    sheet.periods.forEach((p, i) => {
      const wrong = priced.has(p.id) && !p.datesConfirmed && wrongDays(p, words)
      if (!wrong) return
      for (const o of offers) if (periods[i].ranges.some(r => r.from === o.from && r.to === o.to)) o.problems.push(`${wrong} ${t('Correct them under Dates, or confirm them there.')}`)
    })

    const currency = rate?.rate_currency || args.companyCurrency
    const sameRate = hotelsOn(sheet).filter(h => rate && !links[h]?.isNew && links[h]?.rateId === rate.id)
    const blocked = (): string | null => {
      if (!link.board) return t('Choose the meal plan of these prices.')
      if (!rate) {
        return !link.name.trim() ? t('Enter the name of the new hotel.') : !link.city ? t('Choose the city of the new hotel.')
          : zonesOfCity(args.zones, link.city).length > 0 && !link.zone ? t('Choose the area of the new hotel.') : !link.tier ? t('Choose the tier of the new hotel.') : null
      }
      if (sameRate.length > 1) return t('{names} are both linked to this rate. Link only one of them.', { names: sameRate.join(` ${t('and')} `) })
      if (answers.currency && currency !== answers.currency) return otherCurrency(currency, answers.currency, words)
      if (boardOf(rate) !== link.board) return t('Your rate is {saved} and these prices are {read}. One rate holds one meal plan. Choose another room or meal plan, or change the rate on the Hotels page first.', { saved: args.boardLabel(boardOf(rate)), read: args.boardLabel(link.board) })
      return null
    }
    out.push({
      ...planPeriods(rate ? `${rate.id}|${hotel}` : `new|${hotel}`, rate ? seasonsForRow(rate, 'accommodation') : [], offers, words),
      hotel, rate, link, room: room.room, name: rate ? hotelName(rate) : link.name.trim(), city: rate ? rate.city ?? '' : link.city, blocked: blocked(),
    })
  }
  return out
}

/** What one save call sends. */
export function hotelSaveBody(r: PlannedHotel, accepted: AcceptedPeriod[], currency: string, supplierId: string) {
  const common = { currency, periods: accepted, board_basis: r.link.board }
  if (r.rate) return { ...common, rate_id: r.rate.id, updated_at: r.rate.updated_at, offered: [...r.offered] }
  return { ...common, new_rate: { supplier_id: supplierId, property_name: r.name, city: r.city, zone: r.link.zone, tier: r.link.tier, room: r.room } }
}
