// ============================================================================
// A grid save prices from the rates, not from the browser
// ============================================================================
// Every selected item arrives carrying its own price (rateEur / rateNonEur),
// and the save used to store it — and the browser's totals — as sent. The save
// now reads the grid's rate lists again (lib/pricing/grid-rates) and each item
// takes its rate's price as it is in the database at that moment: a rate
// edited since the line was picked prices the trip at the new figure
// (operator decision, 2026-10-11).
//
// An item is found by the id the grid gave it: the option id, a transport
// vehicle's own row id (the AI parser's), or a hotel's single supplement
// (`<hotel id>_supp`). Water typed as an amount is the operator's figure, like
// any typed amount. An item whose rate is no longer in the lists (withdrawn,
// or a line reloaded from before its rate id was stored) keeps the price it
// carries, and the save says so — it is never silently priced at 0.

import { ENGLISH, type Words } from '@/lib/i18n/core'
import type { GridDay, RateOption, SelectedItem } from '@/app/pricing-grid/types'
import { optionsOfEveryTier } from '@/app/pricing-grid/lib/rate-options'
import { isStaySlot } from '@/app/pricing-grid/lib/single-supplement'
import { ratesForNight } from '@/lib/rates/night-rates'
import { routeLabel } from '@/app/pricing-grid/lib/option-filters'
import { isNoVehicle, routeOptionFor } from '@/lib/pricing/route-vehicles'
import { WATER_CUSTOM_ID } from '@/app/pricing-grid/lib/hydrate-rates'

export interface RepricedLine {
  dayNumber: number
  slotId: string
  rateId?: string
  name: string
  from: { eur: number; nonEur: number }
  to: { eur: number; nonEur: number }
}

/** A hotel or ship night no price period covers: saved with no price. */
export interface UnpricedNight { dayNumber: number; slotId: string; rateId?: string; name: string; date: string }

/** A route none of whose vehicles seats the group: saved with no price. */
export const unseatedRoutes = (days: GridDay[]): Array<{ dayNumber: number; name: string }> =>
  days.flatMap(d => (d.slots.find(s => s.slotId === 'route')?.selectedItems ?? [])
    .filter(i => isNoVehicle(i.rateId)).map(i => ({ dayNumber: d.dayNumber, name: routeLabel(i.name) })))

/** What the save says about them; null when there are none. */
export function unseatedWarning(days: GridDay[], pax: number, { t }: Words = ENGLISH): string | null {
  const routes = unseatedRoutes(days)
  if (routes.length === 0) return null
  const list = routes.slice(0, 5).map(r => t('{name} (day {n})', { name: r.name, n: r.dayNumber })).join('; ')
  return t('Not priced: no vehicle seats {pax} people on {list}. Choose the vehicle and how many in the day\'s Transport.', { pax, list: `${list}${routes.length > 5 ? ' …' : ''}` })
}

export interface KeptLine {
  dayNumber: number
  slotId: string
  rateId?: string
  name: string
}

const SUPP_SUFFIX = '_supp'

const num = (v: unknown): number => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** The rate an item is priced from, as an item, or null when it has none. */
function rateFor(slotId: string, item: SelectedItem, options: RateOption[]): SelectedItem | null {
  const id = String(item.rateId ?? '')
  // No vehicle seats the group: it stays at no price until staff choose.
  if (slotId === 'route' && isNoVehicle(id)) return { ...item, rateEur: 0, rateNonEur: 0 }
  const byId = (slotId === 'route' ? routeOptionFor(options, id) : options.find(o => o.id === id))
    ?? (slotId === 'route' ? options.find(o => o.row_id === id) : undefined)
  if (byId) {
    return {
      ...item,
      rateId: byId.id,
      rateEur: num(byId.rateEur),
      rateNonEur: num(byId.rateNonEur),
      // How the rate applies to the group, and whose tip it is: the rate's.
      ...(byId.pricing_basis ? { pricingBasis: byId.pricing_basis, unitCapacity: byId.unit_capacity ?? null } : {}),
      ...(byId.tip_role ? { tipRole: byId.tip_role } : {}),
      ...(byId.child_discount_percent !== undefined ? { childDiscountPercent: byId.child_discount_percent } : {}),
    }
  }
  if (isStaySlot(slotId) && id.endsWith(SUPP_SUFFIX)) {
    const hotel = options.find(o => o.id === id.slice(0, -SUPP_SUFFIX.length))
    if (hotel) {
      // The same figures single-supplement.ts supplementItem() puts in the grid.
      return { ...item, rateEur: num(hotel.single_supp_eur), rateNonEur: num(hotel.single_supp_non_eur) }
    }
  }
  return null
}

export function repriceGridDays(
  days: GridDay[],
  rates: Record<string, RateOption[] | undefined>,
  /** The trip's first day: each hotel and ship night has its own date's price. */
  startDate?: string | null,
): { days: GridDay[]; repriced: RepricedLine[]; kept: KeptLine[]; unpriced: UnpricedNight[] } {
  const repriced: RepricedLine[] = []
  const kept: KeptLine[] = []
  const unpriced: UnpricedNight[] = []
  const out = days.map(day => {
    const night = ratesForNight(rates, startDate, day.dayNumber)
    return {
    ...day,
    slots: (day.slots ?? []).map(slot => {
      // A hotel or ship of any tier with no price that night is still in the
      // rates: the night has no price, it does not keep an old one.
      const options = isStaySlot(slot.slotId)
        ? [...optionsOfEveryTier(night, slot.slotId), ...(night[`${slot.slotId}_other_tiers`] ?? []).filter(o => o.gap_date)]
        : optionsOfEveryTier(night, slot.slotId)
      const selectedItems = (slot.selectedItems ?? []).flatMap(item => {
        // A typed water amount is the operator's own figure.
        if (slot.slotId === 'water' && item.rateId === WATER_CUSTOM_ID) return item
        const priced = rateFor(slot.slotId, item, options)
        if (!priced) {
          kept.push({ dayNumber: day.dayNumber, slotId: slot.slotId, rateId: item.rateId, name: item.name || slot.slotId })
          return { ...item, rateEur: num(item.rateEur), rateNonEur: num(item.rateNonEur) }
        }
        const gap = isStaySlot(slot.slotId) ? options.find(o => o.id === priced.rateId)?.gap_date : null
        if (gap) {
          unpriced.push({ dayNumber: day.dayNumber, slotId: slot.slotId, rateId: priced.rateId, name: item.name || slot.slotId, date: gap })
          return priced
        }
        // No supplement that night: no line, not one at 0.
        if (isStaySlot(slot.slotId) && String(item.rateId).endsWith(SUPP_SUFFIX) && !priced.rateEur && !priced.rateNonEur) return []
        if (priced.rateEur !== num(item.rateEur) || priced.rateNonEur !== num(item.rateNonEur)) {
          repriced.push({
            dayNumber: day.dayNumber,
            slotId: slot.slotId,
            rateId: priced.rateId,
            name: item.name || slot.slotId,
            from: { eur: num(item.rateEur), nonEur: num(item.rateNonEur) },
            to: { eur: priced.rateEur, nonEur: priced.rateNonEur },
          })
        }
        return priced
      })
      return { ...slot, selectedItems }
    }),
    }
  })
  return { days: out, repriced, kept, unpriced }
}

/** What the save tells the operator about the prices it changed or kept. */
export function repriceWarnings(repriced: RepricedLine[], kept: KeptLine[], passport: 'eu' | 'non_eu', unpriced: UnpricedNight[] = [], { t, tn }: Words = ENGLISH): string[] {
  const lineOf = (name: string, day: number) => t('{name} (day {n})', { name, n: day })
  const more = (all: readonly unknown[]) => (all.length > 5 ? ' …' : '')
  const warnings: string[] = []
  if (unpriced.length > 0) {
    const list = unpriced.slice(0, 5).map(u => t('{name} on {date} (day {n})', { name: u.name, date: u.date, n: u.dayNumber })).join('; ')
    warnings.push(tn(unpriced.length, {
      one: 'One night has no price, because no price period covers the date: {list}. The quote cannot be sent until it has one.',
      other: '{count} nights have no price, because no price period covers the date: {list}. The quote cannot be sent until they have one.',
    }, { list: list + more(unpriced) }))
  }
  const rate = (r: { eur: number; nonEur: number }) => (passport === 'eu' ? r.eur : r.nonEur)
  const moved = repriced.filter(r => rate(r.from) !== rate(r.to))
  if (moved.length > 0) {
    const list = moved.slice(0, 5).map(r => `${lineOf(r.name, r.dayNumber)}: ${rate(r.from)} → ${rate(r.to)}`).join('; ')
    warnings.push(tn(moved.length, {
      one: '{count} rate has changed since it was picked, and the trip was saved at today\'s rate: {list}',
      other: '{count} rates have changed since they were picked, and the trip was saved at today\'s rates: {list}',
    }, { list: list + more(moved) }))
  }
  if (kept.length > 0) {
    const list = kept.slice(0, 5).map(k => lineOf(k.name, k.dayNumber)).join('; ')
    warnings.push(tn(kept.length, {
      one: '{count} line was saved at the price it already had — its rate is not in your current rates: {list}. Pick it again to price from your rates.',
      other: '{count} lines were saved at the price they already had — their rates are not in your current rates: {list}. Pick them again to price from your rates.',
    }, { list: list + more(kept) }))
  }
  return warnings
}
