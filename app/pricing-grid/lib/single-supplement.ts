// ============================================
// The accommodation single supplement — when it is sold
// ============================================
// Picking a hotel with a single supplement puts TWO items in the
// accommodation row: the per-person double rate, then a "Single Supplement"
// add-on (SlotRow). The grid keeps the add-on whatever the group size — the
// B2B rate sheet prices the tour leader's single room from it — but the
// quote only CHARGES it to a party of one. The save used to write it for
// every party, × pax, so a 2-pax trip stored a supplement line the quote
// never charged and its services added up to more than its total.
//
// One rule for the calculator and the save: items after the first are the
// supplement, sold only when pax is 1. A ship's cabin is the same: a guest
// alone in it pays the ship's supplement (owner, 2026-12-29).

import type { RateOption, SelectedItem } from '../types'

export function supplementSold(pax: number): boolean {
  return pax === 1
}

const SUPP_SUFFIX = '_supp'
export const isSupplement = (item: { rateId?: string | null }): boolean => String(item.rateId ?? '').endsWith(SUPP_SUFFIX)

/** Where a guest alone pays a supplement: the hotel and the ship. */
export const isStaySlot = (slotId: string): boolean => slotId === 'accommodation' || slotId === 'cruise'

/** A stay's bed and its supplements. A hotel's are every item after the first. */
export function stayParts<T extends { rateId?: string | null }>(slotId: string, items: T[]): { beds: T[]; supplements: T[] } {
  return slotId === 'accommodation'
    ? { beds: items.slice(0, 1), supplements: items.slice(1) }
    : { beds: items.filter(i => !isSupplement(i)), supplements: items.filter(isSupplement) }
}

/** The items of a slot the quote charges for a party of `pax`: all of them,
 *  except the supplement of a hotel or ship for more than one. */
export function soldStayItems<T extends { rateId?: string | null }>(slotId: string, items: T[], pax: number): T[] {
  return !isStaySlot(slotId) || supplementSold(pax) ? items : stayParts(slotId, items).beds
}

/** The supplement item a hotel or ship option adds when picked (none if it has no rate). */
export function supplementItem(opt: RateOption): SelectedItem | null {
  if (!opt.single_supp_eur) return null
  return {
    rateId: `${opt.id}${SUPP_SUFFIX}`,
    name: 'Single Supplement',
    rateEur: opt.single_supp_eur || 0,
    rateNonEur: opt.single_supp_non_eur || 0,
  }
}
