// ============================================
// Prices a grid selection carries vs the grid's own rate list
// ============================================
// A selected item carries its own price (rateEur / rateNonEur), and that price
// is what the calculator adds up. The dropdowns show the price from the grid's
// rate list. Two sources put items in the grid with prices that do not match
// that list (live 2026-09-30: Marriott Mena House selected, the dropdown
// showing 175.89, the day adding 0.00):
//
//   - the AI parser prices from its own rate map, which reads the legacy
//     accommodation columns (empty for a hotel priced by seasons), so a
//     parsed hotel arrived at 0;
//   - a reloaded line whose rate_eur is the column default 0.
//
// And the parser added water to every day as a hidden custom amount of 1:
// the Water row showed "— Select —", yet the calculator counted the 1 — and
// preferred it over any water picked in the row, so picking or removing water
// changed nothing.
//
// hydrateDayRates brings the items in line with the grid's rate list:
//   - 'all'     (a fresh AI parse): every item found in the list takes the
//               list's price — the grid's rates are the authority;
//   - 'missing' (a reload or a restored draft): only an item with no price
//               takes it, so a saved quote's prices are never silently moved.
// Water held as a hidden amount becomes a visible Water item: at the
// company's water rate after a parse, at its own amount otherwise. An item
// with no pricing basis takes its rate's (per group / person / unit). A hotel
// or ship without its single supplement takes it back: the save writes the supplement
// only for a party of one (single-supplement.ts), but the grid keeps it for
// any party — the B2B sheet's tour leader and a later switch to 1 pax use it.
// A transport item takes its rate's current name (the route, and the kind of
// journey), never a name it was saved under.

import type { AllRates, GridDay, RateOption, SelectedItem, SlotValue } from '../types'
import { optionsOfEveryTier } from './rate-options'
import { isStaySlot, isSupplement, supplementItem } from './single-supplement'
import { ratesForNight } from '@/lib/rates/night-rates'

export type HydrateMode = 'all' | 'missing'

/** The id water held at its own amount is shown under in the Water row. */
export const WATER_CUSTOM_ID = 'water-custom'
const WATER_STANDARD_ID = 'water-standard'

function priced(item: SelectedItem): boolean {
  return (Number(item.rateEur) || 0) > 0 || (Number(item.rateNonEur) || 0) > 0
}

function waterSlot(slot: SlotValue, options: RateOption[], mode: HydrateMode): SlotValue {
  if (!(slot.customAmount > 0) || slot.selectedItems.length > 0) return slot
  const standard = options.find(o => o.id === WATER_STANDARD_ID)
  const item: SelectedItem = mode === 'all' && standard
    ? { rateId: standard.id, name: standard.name, rateEur: standard.rateEur, rateNonEur: standard.rateNonEur }
    : { rateId: WATER_CUSTOM_ID, name: 'Water Bottles', rateEur: slot.customAmount, rateNonEur: slot.customAmount }
  return { ...slot, customAmount: 0, selectedItems: [item] }
}

export function hydrateDayRates(
  days: GridDay[],
  rates: Partial<AllRates>,
  mode: HydrateMode,
  /** The trip's first day: a hotel or ship is priced for its own night. */
  startDate?: string | null,
): { days: GridDay[]; changed: number } {
  let changed = 0
  const next = days.map(day => {
    let dayChanged = false
    const nightRates = ratesForNight(rates, startDate, day.dayNumber)
    const slots = day.slots.map(slot => {
      const options = optionsOfEveryTier(nightRates, slot.slotId)
      let out = slot
      if (slot.slotId === 'water') {
        out = waterSlot(slot, options, mode)
        if (out !== slot) changed++
      }
      if (options.length === 0 || out.selectedItems.length === 0) return out
      const byId = new Map(options.map(o => [o.id, o]))
      let itemsChanged = false
      let items = out.selectedItems.map(item => {
        const opt = byId.get(item.rateId)
        if (!opt) return item
        let next = item
        // How the rate applies to the group (per group / person / unit) is
        // the rate's, not the saved line's: a reloaded or parsed item takes it.
        if (opt.pricing_basis && !item.pricingBasis) {
          next = { ...next, pricingBasis: opt.pricing_basis, unitCapacity: opt.unit_capacity ?? null }
        }
        // Whose tip it is, likewise the rate's (guide-rule.ts).
        if (opt.tip_role && !item.tipRole) next = { ...next, tipRole: opt.tip_role }
        // The ticket's child discount, likewise.
        if (opt.child_discount_percent != null && item.childDiscountPercent === undefined) {
          next = { ...next, childDiscountPercent: opt.child_discount_percent }
        }
        // A transport line reloads under the name it was saved with — which
        // may be an old route name, or one without the kind of journey — and
        // read as a route the agency does not have (operator, 2026-10-07).
        // The rate it came from names it now; the price is not touched.
        if (out.slotId === 'route' && opt.name && opt.name !== item.name) {
          next = { ...next, name: opt.name }
        }
        const repriced = !(mode === 'missing' && priced(item)) &&
          (opt.rateEur !== item.rateEur || opt.rateNonEur !== item.rateNonEur)
        if (repriced) next = { ...next, rateEur: opt.rateEur, rateNonEur: opt.rateNonEur }
        if (next === item) return item
        itemsChanged = true
        changed++
        return next
      })
      if (isStaySlot(out.slotId) && items.length > 0) {
        const stay = byId.get(items[0].rateId)
        const supp = stay ? supplementItem(stay) : null
        const had = items.find(isSupplement)
        if (supp && items.length === 1) {
          items = [...items, supp]
          itemsChanged = true
          changed++
        } else if (stay && had && (mode === 'all' || !priced(had)) && (had.rateEur !== (supp?.rateEur ?? 0) || had.rateNonEur !== (supp?.rateNonEur ?? 0))) {
          // It follows the night too: that night's supplement, or none.
          items = items.flatMap(i => (i !== had ? [i] : supp ? [supp] : []))
          itemsChanged = true
          changed++
        }
      }
      return itemsChanged ? { ...out, selectedItems: items } : out
    })
    dayChanged = slots.some((s, i) => s !== day.slots[i])
    return dayChanged ? { ...day, slots } : day
  })
  return { days: changed > 0 ? next : days, changed }
}

/** The hotels and ships of these days at the price of their own night: for a
 *  day that moved to another date. Everything else on the day stays as it is. */
export function priceNights(days: GridDay[], rates: Partial<AllRates>, startDate: string | null | undefined, fromDay = 1): GridDay[] {
  if (!startDate) return days
  return days.map(day => {
    if (day.dayNumber < fromDay) return day
    const stays = day.slots.filter(s => isStaySlot(s.slotId) || s.slotId === 'hotel_services')
    const [priced] = hydrateDayRates([{ ...day, slots: stays }], rates, 'all', startDate).days
    if (priced.slots.every((s, i) => s === stays[i])) return day
    const by = new Map(priced.slots.map(s => [s.slotId, s]))
    return { ...day, slots: day.slots.map(s => by.get(s.slotId) ?? s) }
  })
}
