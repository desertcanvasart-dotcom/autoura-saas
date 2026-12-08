// ============================================
// A version's unchanged lines keep the main quote's price
// ============================================
// A save prices every line at today's rates (grid-reprice). For another version
// of a quote that would mix two things into the difference the customer sees:
// what was changed, and how the exchange rate moved since the main quote was
// saved. So while the main quote is as it was when the version was made, a line
// that is the same in both (same day, same slot, same rate) keeps the main
// quote's price, with the supplier's amount recorded there. What staff changed
// is priced at today's rates.
//
// Pure: the save route and the tests share it.

import type { GridDay } from '@/app/pricing-grid/types'
import type { ThroughoutGuideResult } from '@/app/pricing-grid/lib/throughout-guide'
import { mapServicesToSlots } from '@/app/pricing-grid/lib/slot-mapping'
import type { SupplierCurrencyFields } from './line-supplier-currency'

type Row = Record<string, unknown>

export interface MainLine {
  unit: number
  /** What the supplier is paid, as the main trip recorded it; null = nothing recorded. */
  supplier: SupplierCurrencyFields | null
}
/** The main trip's lines: by day, slot and rate; the travelling guide's by day and label. */
export type MainLines = Map<string, MainLine>

export const mainLineKey = (day: number, slotId: string, rateId: unknown) => `${day}|${slotId}|${String(rateId ?? '')}`
const GUIDE = 'throughout_guide'

export function readMainLines(days: ReadonlyArray<{ id: string; day_number: number }>, services: readonly Row[], pax: number): MainLines {
  const dayOf = new Map(days.map(d => [d.id, d.day_number]))
  const out: MainLines = new Map()
  for (const s of services) {
    const day = dayOf.get(String(s.itinerary_day_id))
    const unit = Number(s.unit_cost)
    if (day === undefined || !Number.isFinite(unit) || unit <= 0) continue
    const line: MainLine = {
      unit,
      supplier: s.supplier_currency && Number(s.supplier_cost_original) > 0 && Number(s.exchange_rate_used) > 0
        ? { supplier_currency: String(s.supplier_currency), supplier_cost_original: Number(s.supplier_cost_original), exchange_rate_used: Number(s.exchange_rate_used) }
        : null,
    }
    const put = (key: string) => { if (!out.has(key)) out.set(key, line) }
    if (String(s.description ?? '').startsWith(`[pricing-grid:${GUIDE}]`)) {
      put(mainLineKey(day, GUIDE, s.service_name))
      if (/\bbed$/.test(String(s.description))) put(mainLineKey(day, GUIDE, 'bed'))
      continue
    }
    // The reload's own reading of a saved line: its slot and rate id.
    for (const slot of mapServicesToSlots([s as never], pax)) for (const item of slot.selectedItems) put(mainLineKey(day, slot.slotId, item.rateId))
  }
  return out
}

/** The days with the main quote's prices on the lines that are the same. */
export function holdMainPrices(days: GridDay[], main: MainLines): GridDay[] {
  return days.map(d => ({
    ...d,
    slots: d.slots.map(s => ({
      ...s,
      selectedItems: s.selectedItems.map(i => {
        const held = main.get(mainLineKey(d.dayNumber, s.slotId, i.rateId))
        return held ? { ...i, rateEur: held.unit, rateNonEur: held.unit } : i
      }),
    })),
  }))
}

/** The same for the travelling guide's own lines. His bed is held while the
 *  night is the main quote's, the customer's own hotel included. */
export function holdGuideExtras(result: ThroughoutGuideResult, days: readonly GridDay[], main: MainLines): ThroughoutGuideResult {
  const sameNight = (dayNumber: number) => {
    const day = days.find(d => d.dayNumber === dayNumber)
    const at = (slotId: string) => day?.slots.find(s => s.slotId === slotId)?.selectedItems[0]?.rateId
    const stay = at('accommodation') ?? at('cruise') ?? day?.ownHotel?.rateId
    return !!stay && ['accommodation', 'cruise'].some(slot => main.has(mainLineKey(dayNumber, slot, stay)))
  }
  const extras = result.extras.map(e => {
    const held = e.kind === 'bed'
      ? (sameNight(e.dayNumber) ? main.get(mainLineKey(e.dayNumber, GUIDE, 'bed')) : undefined)
      : main.get(mainLineKey(e.dayNumber, GUIDE, e.label))
    return held ? { ...e, amountEur: held.unit } : e
  })
  return { ...result, extras, totalEur: Math.round(extras.reduce((sum, e) => sum + e.amountEur, 0) * 100) / 100 }
}
