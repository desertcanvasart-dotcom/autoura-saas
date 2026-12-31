// ============================================
// Pricing Grid — Completeness Gate (consolidation Phase B rich)
// ============================================
// Pure, no side effects. Decides whether a grid is DELIVERABLE.
//
// Requirements derive from each day's COMPONENTS (overnight / sightseeing /
// airport arrival-departure / hotel check-in-out / intercity), which a
// day_type preset fills but the operator can override per-day — so
// combined days work (e.g. a transfer day that also sightsees).
//
// - Transport is TYPE-AWARE when route selectedItems carry their
//   service_type (airport_transfer / day_tour / intercity_transfer);
//   otherwise it degrades to a count check.
// - Entrance fees are CLASS-AWARE when selectedItems carry pricing_class:
//   a `mandatory` fee must be priced; `optional` and `free` never block.
//   Selections without a class fall through to a structural priced/unpriced
//   check.
// - "Priced" for a slot means: at least one selectedItem with a non-zero
//   rate (either passport variant) OR a non-zero customAmount.
//
// Ported from the sibling app (autoura-saas) and adapted to our
// SelectedItem shape. See docs/PRICING-CONSOLIDATION-PLAN.md (Phase B) and the
// migration 20260627_itinerary_days_day_type_components.sql.

import { ENGLISH, type Words } from '@/lib/i18n/core'
import { airportChoice, packageConfig, sellsCruise, type PackageType } from '@/lib/package-types'
import type {
  GridDay,
  GridConfig,
  DayComponents,
  SlotValue,
  SelectedItem,
} from '../types'
import { DAY_TYPE_DEFAULTS, DEFAULT_DAY_TYPE } from '../types'
import { stayChanges } from './stay-changes'

export type IssueSeverity = 'block' | 'warn'

export interface GridIssue {
  dayNumber: number | null // null = grid-level
  severity: IssueSeverity
  code: string
  message: string
}

export interface GridCompleteness {
  /** true ⇔ no 'block' issues — safe to turn into a deliverable quote. */
  complete: boolean
  blocking: number
  warnings: number
  issues: GridIssue[]

  // The save route used to consume the lite gate's { ok, blocking[],
  // warnings[] } shape. These are derived for backwards compatibility so
  // existing consumers keep working without each one being rewritten.
  ok: boolean
  blockingMessages: string[]
  warningMessages: string[]
}

const SLEEP_SLOTS = ['accommodation', 'cruise']
const TRANSPORT_SLOT = 'route'
const FLIGHTS_SLOT = 'flights'
const GUIDE_SLOT = 'guide'
const ENTRANCE_SLOT = 'entrance_fees'
const HOTEL_SERVICES_SLOT = 'hotel_services'
const AIRPORT_SERVICES_SLOT = 'airport_services'

// Transport segment service_types (must match the standardized rate
// vocabulary used by /api/pricing-grid/rates and transportation_rates).
const SEG_AIRPORT = 'airport_transfer'
const SEG_DAY_TOUR = 'day_tour'
const SEG_INTERCITY = 'intercity_transfer'

/** The segment a picked route covers. The rates name the journey more
 *  finely than the gate asks — four hours, eight or twelve; a day trip to
 *  another city and back; one way or back the next day — so a line counts
 *  for its family. Until this, an "Intercity Drop-off" never counted as the
 *  road move and an "Intercity Day Trip" never as the day's sightseeing
 *  transport, and the save was refused with the right vehicle picked. */
const SEGMENT_OF: Record<string, string> = {
  airport_transfer: SEG_AIRPORT,
  day_tour: SEG_DAY_TOUR,
  half_day: SEG_DAY_TOUR,
  long_day_tour: SEG_DAY_TOUR,
  multi_day: SEG_DAY_TOUR,
  intercity_day_trip: SEG_DAY_TOUR,
  intercity_dropoff: SEG_INTERCITY,
  intercity_overnight: SEG_INTERCITY,
  intercity_transfer: SEG_INTERCITY,
}
export const transportSegment = (serviceType: string | undefined): string | undefined =>
  serviceType ? SEGMENT_OF[serviceType] : undefined

const SEG_LABEL: Record<string, string> = {
  [SEG_AIRPORT]: 'airport transfer',
  [SEG_DAY_TOUR]: 'day-tour',
  [SEG_INTERCITY]: 'intercity transfer',
}

/** Explicit day flags override the day-type preset defaults. */
/**
 * What the PACKAGE removes from a day's default requirements.
 *
 * The presets in DAY_TYPE_DEFAULTS describe a day with hotel and airport ('arrival'
 * means airport pickup + hotel check-in), and until this mask existed the
 * gate enforced them for every product: a tours-only trip — no hotels, no
 * airport transfers sold — was BLOCKED for having no accommodation priced
 * on days the customer sleeps in a hotel we did not sell them. The mask
 * turns a package's includes (lib/package-types.ts) into "this component is
 * not part of the product, so its preset default is off".
 *
 * PRECEDENCE: preset default → package mask → the operator's explicit
 * per-day flag. The override wins over the mask on purpose: "this
 * tours-only trip does include one airport pickup, we agreed it specially"
 * is a real sale, and the operator saying so beats the product definition.
 */
type TripAirport = Pick<GridConfig, 'airportPickup' | 'airportDropoff'>

function packageMask(packageType: PackageType | undefined, trip: TripAirport = {}): Partial<DayComponents> {
  const cfg = packageConfig(packageType)
  const airport = airportChoice({ packageType, airportPickup: trip.airportPickup, airportDropoff: trip.airportDropoff })
  const mask: Partial<DayComponents> = {}
  if (!cfg.includes.accommodation) {
    // Cruise Only still has its nights, on board.
    if (!sellsCruise(cfg)) mask.overnight = false
    // No accommodation sold → no hotel check-in/out services to price either.
    mask.hotelCheckIn = false
    mask.hotelCheckOut = false
  }
  if (!airport.pickup) mask.airportArrival = false
  if (!airport.dropoff) mask.airportDeparture = false
  if (!cfg.includes.internalTransfers) {
    mask.intercity = 'none'
  }
  return mask
}

/** Preset defaults, masked by the package, overridden by explicit day flags. */
export function resolveComponents(day: GridDay, packageType?: PackageType, trip?: TripAirport): DayComponents {
  const base = { ...DAY_TYPE_DEFAULTS[day.dayType ?? DEFAULT_DAY_TYPE], ...packageMask(packageType, trip) }
  return {
    overnight: day.overnight ?? base.overnight,
    hasSightseeing: day.hasSightseeing ?? base.hasSightseeing,
    airportArrival: day.airportArrival ?? base.airportArrival,
    airportDeparture: day.airportDeparture ?? base.airportDeparture,
    hotelCheckIn: day.hotelCheckIn ?? base.hotelCheckIn,
    hotelCheckOut: day.hotelCheckOut ?? base.hotelCheckOut,
    intercity: day.intercity ?? base.intercity,
  }
}

function getSlot(day: GridDay, id: string): SlotValue | undefined {
  return day.slots.find((s) => s.slotId === id)
}

/** A selectedItem is priced if either passport variant is > 0. */
function itemIsPriced(item: SelectedItem): boolean {
  return (item.rateEur > 0) || (item.rateNonEur > 0)
}

/** A slot is priced when at least one selectedItem or customAmount has value. */
function slotIsPriced(s: SlotValue | undefined): boolean {
  if (!s) return false
  if ((s.customAmount ?? 0) > 0) return true
  return (s.selectedItems ?? []).some(itemIsPriced)
}

function items(s: SlotValue | undefined): SelectedItem[] {
  return s?.selectedItems ?? []
}

export function gridCompleteness(
  days: GridDay[] | any[],
  config: Partial<GridConfig> | any
): GridCompleteness {
  const issues: GridIssue[] = []
  const dayList: GridDay[] = Array.isArray(days) ? days : []

  if (dayList.length === 0) {
    issues.push({ dayNumber: null, severity: 'block', code: 'empty-grid', message: 'The itinerary has no days.' })
    return summarize(issues)
  }

  // Where the stay changes, read from the nights (stay-changes.ts): a day
  // that moves hotel or boards a ship needs its hotel services even when its
  // own marks do not say check-in or check-out.
  const changes = stayChanges(dayList, null)
  const sellsHotels = packageConfig(config?.packageType).includes.accommodation

  for (const [index, day] of dayList.entries()) {
    const c = resolveComponents(day, config?.packageType, config ?? undefined)
    const dn = day.dayNumber

    // --- Sleep (every overnight day) ---
    // Unless the customer books that night themselves (lib/own-hotels).
    if (c.overnight && !day.ownHotel && !SLEEP_SLOTS.some((id) => slotIsPriced(getSlot(day, id)))) {
      issues.push({
        dayNumber: dn,
        severity: 'block',
        code: 'missing-sleep',
        message: `Day ${dn} is an overnight but has no accommodation or cruise priced.`,
      })
    }

    // --- Transport segments ---
    const need: Record<string, number> = {
      [SEG_AIRPORT]: (c.airportArrival ? 1 : 0) + (c.airportDeparture ? 1 : 0),
      [SEG_DAY_TOUR]: c.hasSightseeing ? 1 : 0,
      [SEG_INTERCITY]: c.intercity === 'road' ? 1 : 0,
    }
    const totalNeed = need[SEG_AIRPORT] + need[SEG_DAY_TOUR] + need[SEG_INTERCITY]
    if (totalNeed > 0) {
      const route = getSlot(day, TRANSPORT_SLOT)
      const routeItems = items(route)
      const typeAware = routeItems.some((s) => s.serviceType !== undefined)

      if (typeAware) {
        for (const seg of [SEG_AIRPORT, SEG_DAY_TOUR, SEG_INTERCITY]) {
          if (need[seg] === 0) continue
          const have = routeItems.filter((s) => transportSegment(s.serviceType) === seg && itemIsPriced(s)).length
          if (have < need[seg]) {
            issues.push({
              dayNumber: dn,
              severity: 'block',
              code: `missing-transport-${seg}`,
              message: `Day ${dn} needs ${need[seg]} ${SEG_LABEL[seg]} segment(s) but ${have} priced.`,
            })
          }
        }
      } else {
        // Count-based fallback: route lines don't carry service_type yet
        // (legacy itinerary loaded before the rates route attached it).
        const priced = routeItems.filter(itemIsPriced).length + ((route?.customAmount ?? 0) > 0 ? 1 : 0)
        if (priced < totalNeed) {
          const want = Object.entries(need)
            .filter(([, n]) => n > 0)
            .map(([seg, n]) => `${n}× ${SEG_LABEL[seg]}`)
            .join(', ')
          issues.push({
            dayNumber: dn,
            severity: 'block',
            code: 'missing-transport',
            message: `Day ${dn} needs ${totalNeed} transport segment(s) (${want}) but ${priced} priced.`,
          })
        }
      }
    }

    // --- Flight (intercity by air) ---
    if (c.intercity === 'flight' && !slotIsPriced(getSlot(day, FLIGHTS_SLOT))) {
      issues.push({
        dayNumber: dn,
        severity: 'block',
        code: 'missing-flight',
        message: `Day ${dn} is a flight transfer but no flight is priced.`,
      })
    }

    // --- Guide (sightseeing days, only when the Guide toggle is on) ---
    if (c.hasSightseeing && config?.withGuide && !slotIsPriced(getSlot(day, GUIDE_SLOT))) {
      issues.push({
        dayNumber: dn,
        severity: 'block',
        code: 'missing-guide',
        message: `Day ${dn} is a sightseeing day but no guide is priced.`,
      })
    }

    // --- Entrance fees (class-aware): a selected MANDATORY fee must be priced ---
    for (const sel of items(getSlot(day, ENTRANCE_SLOT))) {
      if (sel.pricingClass === 'mandatory' && !itemIsPriced(sel)) {
        issues.push({
          dayNumber: dn,
          severity: 'block',
          code: 'unpriced-mandatory-entrance',
          message: `Day ${dn}: mandatory entrance "${sel.name}" has no price.`,
        })
      }
    }

    // --- Hotel services (check-in / check-out events) ---
    if (!day.ownHotel && (c.hotelCheckIn || c.hotelCheckOut) && !slotIsPriced(getSlot(day, HOTEL_SERVICES_SLOT))) {
      const which = c.hotelCheckIn && c.hotelCheckOut ? 'check-in & check-out' : c.hotelCheckIn ? 'check-in' : 'check-out'
      issues.push({
        dayNumber: dn,
        severity: 'block',
        code: 'missing-hotel_services',
        message: `Day ${dn} has a hotel ${which} but no hotel services priced.`,
      })
    } else if (sellsHotels && !day.ownHotel && !(c.hotelCheckIn || c.hotelCheckOut)
      && (changes[index].checkIn || changes[index].checkOut) && !slotIsPriced(getSlot(day, HOTEL_SERVICES_SLOT))) {
      const ch = changes[index]
      const parts = [
        ch.checkOut ? `check-out${ch.checkOutCity ? ` in ${ch.checkOutCity}` : ''}` : null,
        ch.checkIn ? `check-in${ch.checkInCity ? ` in ${ch.checkInCity}` : ''}` : null,
      ].filter(Boolean).join(' and ')
      issues.push({
        dayNumber: dn,
        severity: 'warn',
        code: 'missing-hotel_services',
        message: `Day ${dn} changes stay (${parts}) but no hotel services are priced.`,
      })
    }

    // --- Airport services (arrival / departure events) ---
    if ((c.airportArrival || c.airportDeparture) && !slotIsPriced(getSlot(day, AIRPORT_SERVICES_SLOT))) {
      const which = c.airportArrival && c.airportDeparture ? 'arrival & departure' : c.airportArrival ? 'arrival' : 'departure'
      issues.push({
        dayNumber: dn,
        severity: 'block',
        code: 'missing-airport_services',
        message: `Day ${dn} has an airport ${which} but no airport services priced.`,
      })
    }

    // --- Cross-cutting per slot ---
    for (const s of day.slots) {
      // A selection that priced to €0 → warn, UNLESS every selection is
      // a known free item.
      const hasSel = (s.selectedItems?.length ?? 0) > 0
      if (hasSel && !slotIsPriced(s)) {
        const allFree = s.selectedItems!.every((x) => x.pricingClass === 'free')
        if (!allFree) {
          issues.push({
            dayNumber: dn,
            severity: 'warn',
            code: 'zero-resolved-selection',
            message: `Day ${dn}: "${s.slotId}" has a selection that priced to €0 — confirm it is intentionally free.`,
          })
        }
      }
    }
  }

  return summarize(issues)
}

function summarize(issues: GridIssue[]): GridCompleteness {
  const blockingIssues = issues.filter((i) => i.severity === 'block')
  const warningIssues = issues.filter((i) => i.severity === 'warn')
  return {
    complete: blockingIssues.length === 0,
    blocking: blockingIssues.length,
    warnings: warningIssues.length,
    issues,
    // Back-compat fields the prior save route consumed.
    ok: blockingIssues.length === 0,
    blockingMessages: blockingIssues.map((i) => i.message),
    warningMessages: warningIssues.map((i) => i.message),
  }
}

// ============================================
// Save's warning: nights with no hotel or cruise (owner, 2026-12-06)
// ============================================
// The grid used to stop before saving an under-priced trip; that warning was
// dropped in June (75bd4cc5), and a cruise-and-land package saved with no
// hotel or ship on any night — its price left every night out
// (ITN-S-2026-2884). Save asks again, for the nights only: a package that
// sells no hotel (tours only, day trips) has no such night by its mask.

/** The day numbers that are a night of the package with no hotel or cruise priced. */
export function nightsWithoutStay(days: GridDay[], config: Partial<GridConfig> | undefined): number[] {
  return gridCompleteness(days, config ?? {}).issues
    .filter(i => i.code === 'missing-sleep' && i.dayNumber != null)
    .map(i => i.dayNumber as number)
    .sort((a, b) => a - b)
}

/** "Day 4", "Days 2–8", "Days 2–4 and 7". */
export function dayList(numbers: readonly number[], { t }: Words = ENGLISH): string {
  const runs: string[] = []
  for (let i = 0; i < numbers.length; i++) {
    let j = i
    while (j + 1 < numbers.length && numbers[j + 1] === numbers[j] + 1) j++
    runs.push(j > i ? `${numbers[i]}–${numbers[j]}` : `${numbers[i]}`)
    i = j
  }
  const joined = runs.length > 1 ? t('{list} and {last}', { list: runs.slice(0, -1).join(', '), last: runs[runs.length - 1] }) : runs[0] ?? ''
  return numbers.length === 1 ? t('Day {list}', { list: joined }) : t('Days {list}', { list: joined })
}
