// ============================================
// PRICING GRID — Pure Calculation Engine
// No conditionals about day type. Just math.
// ============================================

import { isNoVehicle, vehicleCount, vehicleThatSeats } from '@/lib/pricing/route-vehicles'
import type {
  GridDay, GridConfig, SlotValue, SelectedItem, RateOption,
  DayCalc, GridTotals, PaxRangeResult, SLOT_DEFINITIONS,
} from '../types'
import { priceAcrossPax } from '@/lib/pricing/pax-range'
import { markupAdjustment, markupTypeOfSlot, overallMarkup, type MarkupType } from '@/lib/pricing/markup'
import { childCosts, childParty, type ChildCost, type ChildParty } from '@/lib/pricing/child-price'
import { soldItems, customAmountSold } from './guide-rule'
import { BASIS_SLOTS, itemCost, itemBasis } from './item-basis'
import { unitsFor } from '@/lib/pricing/pricing-basis'
import { isStaySlot, soldStayItems, stayParts } from './single-supplement'

// --- Helpers ---

function getRate(item: { rateEur: number; rateNonEur: number }, passport: 'eu' | 'non_eu'): number {
  return passport === 'eu' ? item.rateEur : item.rateNonEur
}

function slotTotal(slot: SlotValue, passport: 'eu' | 'non_eu'): number {
  if (slot.customAmount > 0) return slot.customAmount
  return slot.selectedItems.reduce((sum, item) => sum + getRate(item, passport), 0)
}

// --- Per-Day Calculation ---

const GROUP_SLOT_IDS = new Set([
  'route', 'guide', 'airport_services', 'hotel_services',
  'tipping', 'boat_rides', 'other_group'
])

const PP_SLOT_IDS = new Set([
  'accommodation', 'entrance_fees', 'flights', 'experiences',
  'meals', 'water', 'cruise', 'other_pp'
])

/** Adds one slot's cost to `into`, unrounded: the group's and each person's. */
function addSlotCost(slot: SlotValue, config: GridConfig, into: { group: number; perPerson: number }): void {
  const { pax, passport } = config
  const cost = slotTotal(slot, passport)

  // Airport / hotel services and activities: each item by its own rate's
  // basis — per group, per person or per unit (item-basis.ts).
  if (BASIS_SLOTS.has(slot.slotId) && !(slot.customAmount > 0)) {
    for (const item of slot.selectedItems) {
      const part = itemCost(slot.slotId, item, getRate(item, passport), pax)
      into.group += part.group
      into.perPerson += part.perPerson
    }
    return
  }

  if (GROUP_SLOT_IDS.has(slot.slotId)) {
    // Guide off: the guide slot sells nothing and tipping only its non-guide
    // tips — the same rule the save applies (guide-rule.ts).
    if (!customAmountSold(slot.slotId, config.withGuide)) {
      into.group += soldItems(slot, config.withGuide).reduce((sum, item) => sum + getRate(item, passport), 0)
      return
    }
    into.group += cost

  } else if (PP_SLOT_IDS.has(slot.slotId)) {
    if (isStaySlot(slot.slotId)) {
      // Hotel or ship: pp_double_eur is already a per-person rate; a party
      // of one also pays the single supplement (single-supplement.ts). A
      // typed amount is per person and wins, as in every slot and the save.
      if (slot.customAmount > 0) {
        into.perPerson += slot.customAmount
      } else {
        into.perPerson += soldStayItems(slot.slotId, slot.selectedItems, pax)
          .reduce((sum, item) => sum + getRate(item, passport), 0)
      }
    } else {
      into.perPerson += cost
    }
  }
}

/** One slot's cost, the calculator's way: what the group pays once and what each person pays. */
export function slotCostParts(slot: SlotValue, config: GridConfig): { group: number; perPerson: number } {
  const into = { group: 0, perPerson: 0 }
  addSlotCost(slot, config, into)
  return into
}

/** One per person service of a slot, and what it costs an adult and each child. */
export interface ChildLine {
  /** Its place in selectedItems; null = the slot's typed amount. */
  itemIndex: number | null
  name: string | null
  adult: number
  children: ChildCost[]
  /** The same by the rules alone, without the amounts staff typed. */
  byRules: ChildCost[]
}

/** The slot's services a child can have an own price for. Group costs are split equally, so they are not here. */
export function childLines(slot: SlotValue, config: GridConfig, party: ChildParty): ChildLine[] {
  const { pax, passport } = config
  const type = markupTypeOfSlot(slot.slotId)
  const line = (itemIndex: number | null, name: string | null, adult: number, opts: { ticketDiscount?: number | null; typed?: Array<number | null> }): ChildLine => ({
    itemIndex, name, adult,
    children: childCosts(party, type, adult, opts),
    byRules: childCosts(party, type, adult, { ticketDiscount: opts.ticketDiscount }),
  })

  if (slot.customAmount > 0) {
    return PP_SLOT_IDS.has(slot.slotId) ? [line(null, null, slot.customAmount, { typed: slot.childAmounts })] : []
  }
  const items = soldStayItems(slot.slotId, slot.selectedItems, pax)
  return items.flatMap((item, i) => {
    const perPerson = BASIS_SLOTS.has(slot.slotId)
      ? itemBasis(slot.slotId, item) === 'per_person'
      : PP_SLOT_IDS.has(slot.slotId)
    return perPerson
      ? [line(i, item.name, getRate(item, passport), { ticketDiscount: item.childDiscountPercent, typed: item.childAmounts })]
      : []
  })
}

/** What each child does NOT pay of the adult's cost in one slot. */
export function childReductions(slot: SlotValue, config: GridConfig, party: ChildParty): number[] {
  const out = party.ages.map(() => 0)
  for (const l of childLines(slot, config, party)) l.children.forEach((c, i) => { out[i] += l.adult - c.cost })
  return out
}

export function calculateDay(day: GridDay, config: GridConfig): DayCalc {
  const { pax } = config
  const sum = { group: 0, perPerson: 0 }
  for (const slot of day.slots) addSlotCost(slot, config, sum)
  const groupTotal = sum.group
  const perPersonTotal = sum.perPerson

  const groupPerPerson = pax > 0 ? groupTotal / pax : 0
  const dailyPerPerson = groupPerPerson + perPersonTotal
  // Adults and shared costs as always, less what the children do not pay.
  const party = childParty(config)
  const reduction = party
    ? day.slots.reduce((sum, slot) => sum + childReductions(slot, config, party).reduce((a, b) => a + b, 0), 0)
    : 0
  const dailyTotal = dailyPerPerson * pax - reduction

  return {
    groupTotal: round2(groupTotal),
    perPersonTotal: round2(perPersonTotal),
    groupPerPerson: round2(groupPerPerson),
    dailyPerPerson: round2(dailyPerPerson),
    dailyTotal: round2(dailyTotal),
  }
}

/** The trip's cost per person, by type of service (lib/pricing/markup). */
function costPerPersonByType(days: GridDay[], config: GridConfig, throughoutGroupExtraEur: number): Partial<Record<MarkupType, number>> {
  const { pax } = config
  const byType: Partial<Record<MarkupType, number>> = {}
  const add = (slotId: string, amount: number) => {
    const type = markupTypeOfSlot(slotId)
    byType[type] = (byType[type] ?? 0) + amount
  }
  for (const day of days) {
    for (const slot of day.slots) {
      const cost = { group: 0, perPerson: 0 }
      addSlotCost(slot, config, cost)
      add(slot.slotId, (pax > 0 ? cost.group / pax : 0) + cost.perPerson)
    }
  }
  if (pax > 0) add('throughout_guide', throughoutGroupExtraEur / pax)
  return byType
}

/**
 * The whole group's cost by type at one size of the rate sheet. Uses the
 * sheet's own rules: the vehicle re-chosen for the size, and beds at the double
 * rate at every size (the supplement is sold apart).
 */
export function sheetCostByType(
  days: GridDay[],
  config: GridConfig,
  pax: number,
  tierIndex: TransportTierIndex,
  opts?: { throughoutGroupExtraEur?: number; leader?: boolean },
): Partial<Record<MarkupType, number>> {
  const byType: Partial<Record<MarkupType, number>> = {}
  const add = (type: MarkupType, amount: number) => { byType[type] = (byType[type] ?? 0) + amount }
  const leader = opts?.leader === true
  for (const day of days) {
    for (const slot of day.slots) {
      if (slot.slotId === 'route') continue
      const cost = { group: 0, perPerson: 0 }
      addSlotCost(slot, { ...config, pax: isStaySlot(slot.slotId) ? Math.max(2, pax) : leader && BASIS_SLOTS.has(slot.slotId) ? pax + 1 : pax }, cost)
      // The tour leader costs one more person, in a single room.
      add(markupTypeOfSlot(slot.slotId), cost.group + cost.perPerson * (leader ? pax + 1 : pax))
      if (leader && isStaySlot(slot.slotId) && !(slot.customAmount > 0)) {
        add(markupTypeOfSlot(slot.slotId), stayParts(slot.slotId, slot.selectedItems).supplements.reduce((sum, item) => sum + getRate(item, config.passport), 0))
      }
    }
  }
  add('transport', transportForPax(days, config, pax + (leader ? 1 : 0), tierIndex))
  add('guide', opts?.throughoutGroupExtraEur ?? 0)
  return byType
}

// --- Grand Totals ---

export function calculateGrandTotals(
  days: GridDay[],
  config: GridConfig,
  opts?: {
    /** The throughout guide's extras (bed/meals/flight seats) as ONE group
     *  cost, from computeThroughoutGuideExtras (B-item 3). */
    throughoutGroupExtraEur?: number
  }
): GridTotals {
  const { pax, marginPercent } = config

  let costPerPerson = 0
  for (const day of days) {
    const calc = calculateDay(day, config)
    costPerPerson += calc.dailyPerPerson
  }
  // Throughout guide (B3): a group cost, divided across the paying guests.
  if (opts?.throughoutGroupExtraEur && pax > 0) {
    costPerPerson += opts.throughoutGroupExtraEur / pax
  }

  const totalCost = costPerPerson * pax
  // Clamp margin to reasonable range (0-200%)
  const safeMargin = Math.max(0, Math.min(isNaN(marginPercent) ? 0 : marginPercent, 200))
  const marginMultiplier = 1 + safeMargin / 100
  // Types with a markup of their own move the price from there.
  const ownMarkups = config.markupByType
    ? markupAdjustment(costPerPersonByType(days, config, opts?.throughoutGroupExtraEur ?? 0), safeMargin, config.markupByType)
    : 0
  const sellingPricePerPerson = round2(costPerPerson * marginMultiplier + ownMarkups)

  const party = childParty(config)
  if (party) {
    // A child's price is the adult's, less what the child does not pay, at the
    // same markups. Each person's price is rounded, then added up.
    const children = party.ages.map((age, i) => {
      const byType: Partial<Record<MarkupType, number>> = {}
      let reduction = 0
      for (const day of days) {
        for (const slot of day.slots) {
          const amount = childReductions(slot, config, party)[i]
          const type = markupTypeOfSlot(slot.slotId)
          byType[type] = (byType[type] ?? 0) + amount
          reduction += amount
        }
      }
      const cost = costPerPerson - reduction
      const price = cost * marginMultiplier + ownMarkups - markupAdjustment(byType, safeMargin, config.markupByType)
      return { age, cost, price: round2(price) }
    })
    const cost = round2(costPerPerson * (pax - children.length) + children.reduce((sum, c) => sum + c.cost, 0))
    const price = round2(sellingPricePerPerson * (pax - children.length) + children.reduce((sum, c) => sum + c.price, 0))
    return {
      costPerPerson: round2(costPerPerson),
      totalCost: cost,
      marginAmount: round2(price - cost),
      sellingPricePerPerson,
      sellingPriceTotal: price,
      children: children.map(c => ({ ...c, cost: round2(c.cost) })),
    }
  }

  const sellingPriceTotal = round2(sellingPricePerPerson * pax)
  const marginAmount = round2(sellingPriceTotal - totalCost)

  return {
    costPerPerson: round2(costPerPerson),
    totalCost: round2(totalCost),
    marginAmount,
    sellingPricePerPerson,
    sellingPriceTotal,
  }
}

// ============================================
// MULTI-PAX RATE SHEET (B2B shape)
// ============================================
// The grid prices a single GridConfig.pax. The B2B rate sheet is the SAME trip
// priced across a pax range. The cost decomposes as:
//
//     totalCost(pax) = GroupFixed + Transport(pax) + PerPerson × pax
//
// where PerPerson (accommodation double-occupancy PPD, entrance, meals, water,
// cruise, flights) and GroupFixed (guide, tipping, airport/hotel services, boat
// rides) are pax-invariant, and Transport(pax) is the ONE non-linear term — the
// vehicle tier (Sedan→Minivan→Van→Minibus→Bus) is re-selected by group size.
// This mirrors auto-pricing-service's per-pax loop exactly; here the inputs are
// grid slots instead of derived day services. "One engine, two shapes."

/** The markup to show: the quote's one percentage, or the overall one when types have their own. */
export function shownMarkup(totals: GridTotals, config: Pick<GridConfig, 'marginPercent' | 'markupByType'>): number {
  if (!config.markupByType) return config.marginPercent
  return Math.round(overallMarkup(totals.totalCost, totals.sellingPriceTotal, config.marginPercent) * 10) / 10
}

const MARGIN_CAP = 200

/** One vehicle tier of a transport row: a capacity band and its rates. */
export interface TransportTier {
  id: string
  capMin: number
  capMax: number
  rateEur: number
  rateNonEur: number
}

/**
 * Index of transport rowId → its vehicle tiers, built from the route rate
 * options the grid already fetched. The rates route encodes each option id as
 * `${rowId}__${tier}` (e.g. `abc__minivan`) and attaches capacity_min/max, so
 * a single transport SERVICE (the rowId) recovers all of its vehicle tiers.
 */
export type TransportTierIndex = Map<string, TransportTier[]>

export function buildTransportTierIndex(routeOptions: RateOption[]): TransportTierIndex {
  const index: TransportTierIndex = new Map()
  for (const opt of routeOptions) {
    const sep = opt.id.indexOf('__')
    if (sep === -1) continue // non-tiered — priced flat
    const rowId = opt.id.slice(0, sep)
    const tier: TransportTier = {
      id: opt.id,
      capMin: opt.capacity_min ?? 1,
      capMax: opt.capacity_max ?? Number.MAX_SAFE_INTEGER,
      rateEur: opt.rateEur,
      rateNonEur: opt.rateNonEur,
    }
    const existing = index.get(rowId)
    if (existing) existing.push(tier)
    else index.set(rowId, [tier])
  }
  return index
}

/**
 * Cost of one transport selection for a group, or null when no vehicle seats
 * it: that size is on request (lib/pricing/route-vehicles). A tier-encoded
 * selection (`rowId__tier`) is RE-RESOLVED to the vehicle for the group, as the
 * list and the save do (option-filters vehicleForPax); the stored tier's rate
 * is ignored. Several of one vehicle, chosen by staff, carry the sizes they
 * seat and no single vehicle does. A non-tiered selection (custom) is a flat
 * group cost at its stored rate.
 */
function resolveTransportRate(
  item: SelectedItem,
  pax: number,
  passport: 'eu' | 'non_eu',
  tierIndex: TransportTierIndex,
): number | null {
  const sep = item.rateId.indexOf('__')
  const tiers = sep === -1 ? undefined : tierIndex.get(item.rateId.slice(0, sep))
  if (!tiers || tiers.length === 0) return isNoVehicle(item.rateId) ? null : getRate(item, passport)
  const seat = (t: TransportTier) => ({ ...t, capacity_min: t.capMin, capacity_max: t.capMax })
  const one = vehicleThatSeats(tiers.map(seat), pax)
  if (one) return getRate(one, passport)
  const { id, count } = vehicleCount(item.rateId)
  const chosen = count > 1 ? tiers.find(t => t.id === id) : undefined
  return chosen && chosen.capMax * count >= pax ? round2(getRate(chosen, passport) * count) : null
}

/**
 * Pax-invariant aggregates: group costs (excluding transport) and per-person
 * costs, plus the whole-tour single supplement. Computed once; reused at every
 * pax count. Mirrors calculateDay's group/per-person rules (withGuide toggle,
 * tipping guide-exclusion, accommodation double-occupancy PPD).
 */
function aggregateNonTransport(days: GridDay[], config: GridConfig) {
  const { passport, withGuide } = config
  let groupFixed = 0
  let perPerson = 0
  let singleSupplement = 0

  for (const day of days) {
    for (const slot of day.slots) {
      if (slot.slotId === 'route') continue // transport is pax-dependent — handled separately

      // Items priced by their own basis: per group → fixed, per person →
      // per person; per unit depends on the group size, so unitCostsForPax
      // adds it at each count.
      if (BASIS_SLOTS.has(slot.slotId) && !(slot.customAmount > 0)) {
        for (const item of slot.selectedItems) {
          const basis = itemBasis(slot.slotId, item)
          const rate = getRate(item, passport)
          if (basis === 'per_person') perPerson += rate
          else if (basis === 'flat') groupFixed += rate
        }
        continue
      }

      if (GROUP_SLOT_IDS.has(slot.slotId)) {
        if (!customAmountSold(slot.slotId, withGuide)) {
          groupFixed += soldItems(slot, withGuide).reduce((sum, item) => sum + getRate(item, passport), 0)
          continue
        }
        groupFixed += slotTotal(slot, passport)

      } else if (PP_SLOT_IDS.has(slot.slotId)) {
        if (isStaySlot(slot.slotId)) {
          // A typed amount wins, as in calculateDay and the save.
          if (slot.customAmount > 0) {
            perPerson += slot.customAmount
          } else {
            // The double-occupancy per-person rate, and the supplement apart.
            const { beds, supplements } = stayParts(slot.slotId, slot.selectedItems)
            for (const item of beds) perPerson += getRate(item, passport)
            for (const item of supplements) singleSupplement += getRate(item, passport)
          }
        } else {
          perPerson += slotTotal(slot, passport)
        }
      }
    }
  }

  return { groupFixed, perPerson, singleSupplement }
}

/** Per-unit items (a room of 2, a boat of 6) at a given pax count. */
function unitCostsForPax(days: GridDay[], config: GridConfig, pax: number): number {
  let total = 0
  for (const day of days) {
    for (const slot of day.slots) {
      if (!BASIS_SLOTS.has(slot.slotId) || slot.customAmount > 0) continue
      for (const item of slot.selectedItems) {
        if (itemBasis(slot.slotId, item) !== 'per_unit') continue
        total += getRate(item, config.passport) * unitsFor(pax, item.unitCapacity)
      }
    }
  }
  return total
}

/** Whole-tour transport cost at a given pax count (vehicle re-selected per pax). */
function transportForPax(
  days: GridDay[],
  config: GridConfig,
  pax: number,
  tierIndex: TransportTierIndex,
): number {
  const { passport } = config
  let total = 0
  for (const day of days) {
    const slot = day.slots.find(s => s.slotId === 'route')
    if (!slot) continue
    if (slot.customAmount > 0) {
      total += slot.customAmount // flat custom transport — pax-invariant
      continue
    }
    for (const item of slot.selectedItems) {
      total += resolveTransportRate(item, pax, passport, tierIndex) ?? 0
    }
  }
  return total
}

/** Does a group of this size have a route no vehicle seats it on? */
function onRequestAt(days: GridDay[], config: GridConfig, people: number, tierIndex: TransportTierIndex): boolean {
  return days.some(day => {
    const slot = day.slots.find(s => s.slotId === 'route')
    return !!slot && !(slot.customAmount > 0) && slot.selectedItems.some(item => resolveTransportRate(item, people, config.passport, tierIndex) === null)
  })
}

/**
 * Price the trip across a pax range — the B2B rate sheet, produced from the
 * same grid slots that drive the single-quote (B2C) shape.
 *
 * @param tierIndex Built from the grid's already-fetched route rate options via
 *   buildTransportTierIndex(allRates.route).
 */
export function calculatePaxRange(
  days: GridDay[],
  config: GridConfig,
  tierIndex: TransportTierIndex,
  opts?: {
    paxFrom?: number
    paxTo?: number
    /** Throughout guide (B-item 3): his extras join the group-fixed costs
     *  (the sheet keeps the meal lines at every count — the documented
     *  approximation). His seat is never counted when a vehicle is chosen
     *  (owner, 2026-12-29); a tour leader is a traveller, and is. */
    throughoutGroupExtraEur?: number
  },
): PaxRangeResult {
  const safeMargin = Math.max(0, Math.min(isNaN(config.marginPercent) ? 0 : config.marginPercent, MARGIN_CAP))
  const { groupFixed, perPerson, singleSupplement } = aggregateNonTransport(days, config)

  // The per-pax math is the shared core primitive — the grid only supplies the
  // shape-specific bits: aggregates, a tier-index transport resolver, and the
  // leader-cost policy (leader takes a single room + their own per-person costs).
  const paxPricing = priceAcrossPax({
    groupFixed: groupFixed + (opts?.throughoutGroupExtraEur ?? 0),
    perPerson,
    marginPercent: safeMargin,
    // Transport and per-unit items are the costs that step with group size.
    transportAt: (pax) => transportForPax(days, config, pax, tierIndex) + unitCostsForPax(days, config, pax),
    onRequestAt: (people) => onRequestAt(days, config, people, tierIndex),
    tourLeaderCost: perPerson + singleSupplement,
    // Each size by its own costs: one size's overall markup is never another's.
    markupAdjustmentAt: config.markupByType
      ? ({ pax, leader }) => markupAdjustment(sheetCostByType(days, config, pax, tierIndex, { ...opts, leader }), safeMargin, config.markupByType)
      : undefined,
    paxFrom: opts?.paxFrom,
    paxTo: opts?.paxTo,
  })

  return {
    paxPricing,
    singleSupplement: round2(singleSupplement),
    currency: config.currency,
  }
}

// --- Currency Conversion ---

export function convertAmount(eurAmount: number, exchangeRate: number | null): number {
  if (!exchangeRate) return eurAmount
  return round2(eurAmount * exchangeRate)
}

// --- Utility ---

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

// --- Create empty slot values for a new day ---

export function createEmptySlots(): SlotValue[] {
  const { SLOT_DEFINITIONS } = require('../types')
  return SLOT_DEFINITIONS.map((def: typeof SLOT_DEFINITIONS[number]) => ({
    slotId: def.slotId,
    selectedItems: [],
    customAmount: 0,
  }))
}
