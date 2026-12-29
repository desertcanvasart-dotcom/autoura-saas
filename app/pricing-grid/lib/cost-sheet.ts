// ============================================
// The trip cost sheet (docs/plans/COST-EXPORT.md)
// ============================================
// The Quote Builder's trip as a table of net costs: one row per line, the
// markup each line sells at, and the totals. Downloaded as an Excel file
// (cost-sheet-xlsx.ts) so the operator can work on it: change one line's
// percentage, send it to a partner, set it beside a hotel's reply.
//
// The rows come from the calculator's own split (slotCostParts,
// childReductions), so with the percentages unchanged the sheet adds up to
// what the Quote Builder shows. A slot whose items do not add up to the
// calculator's figure is shown as one row with the calculator's figure: the
// totals are never wrong, only less detailed.
//
// Pure: the button and the tests share it.

import type { GridConfig, GridDay, GridTotals, SelectedItem, SlotValue } from '../types'
import { SLOT_DEFINITIONS } from '../types'
import { childReductions, slotCostParts } from './calculator'
import { BASIS_SLOTS, itemCost } from './item-basis'
import { customAmountSold, soldItems } from './guide-rule'
import { soldStayItems } from './single-supplement'
import { childParty } from '@/lib/pricing/child-price'
import { MARKUP_TYPES, MARKUP_TYPE_LABELS, markupFor, markupTypeOfSlot, type MarkupType } from '@/lib/pricing/markup'

export type CostBasis = 'per_group' | 'per_person' | 'per_unit' | 'per_child'

export interface CostLine {
  day: number | null
  /** ISO date, when the trip has a start date. */
  date: string | null
  city: string
  type: MarkupType
  /** The Quote Builder row, e.g. "Accommodation". */
  service: string
  item: string
  basis: CostBasis
  unitCost: number
  quantity: number
  /** What the line costs the whole group (negative for a child's discount). */
  netCost: number
  /** The markup on cost this line sells at, in percent. */
  markupPercent: number
}

export interface CostTypeRow {
  type: MarkupType
  label: string
  netCost: number
  markupPercent: number
}

export interface CostSheetSize {
  pax: number
  netCost: number
  sellingPrice: number
  /** No vehicle seats this many: no price to list. */
  onRequest?: true
}

export interface CostSheet {
  tripName: string
  quoteNumber: string | null
  clientName: string
  startDate: string | null
  endDate: string | null
  guests: number
  childAges: Array<number | null>
  passport: string
  guideLanguage: string
  currency: string
  /** Rates' currency → shown currency; null when shown as saved. */
  exchangeRate: number | null
  generalMarkup: number
  lines: CostLine[]
  byType: CostTypeRow[]
  /** What the Quote Builder shows, in the shown currency. */
  app: { netCost: number; sellingPrice: number; pricePerPerson: number }
  /** B2B: the cost and price at each group size. */
  sizes: CostSheetSize[] | null
}

export const BASIS_LABELS: Record<CostBasis, string> = {
  per_group: 'per group',
  per_person: 'per person',
  per_unit: 'per unit',
  per_child: 'per child',
}

const round2 = (n: number) => Math.round(n * 100) / 100

const SLOT_LABEL = new Map(SLOT_DEFINITIONS.map(d => [d.slotId, d.label]))

function rateOf(item: Pick<SelectedItem, 'rateEur' | 'rateNonEur'>, passport: GridConfig['passport']): number {
  return passport === 'eu' ? item.rateEur : item.rateNonEur
}

function addDays(iso: string, n: number): string | null {
  const d = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return null
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** The markup a type sells at: its own, else the general one (clamped as the calculator does). */
export function lineMarkup(type: MarkupType, config: Pick<GridConfig, 'marginPercent' | 'markupByType'>): number {
  const general = Math.max(0, Math.min(Number.isFinite(config.marginPercent) ? config.marginPercent : 0, 200))
  return markupFor(type, general, config.markupByType)
}

type Part = Pick<CostLine, 'item' | 'basis' | 'unitCost' | 'quantity' | 'netCost'>

/** One slot's lines in the rates' currency, item by item, the calculator's way. */
function slotParts(slot: SlotValue, config: GridConfig): Part[] {
  const { pax, passport } = config
  const typed = slot.customAmount > 0
  const perPerson = (item: string, rate: number): Part => ({ item, basis: 'per_person', unitCost: rate, quantity: pax, netCost: rate * pax })
  const perGroup = (item: string, amount: number): Part => ({ item, basis: 'per_group', unitCost: amount, quantity: 1, netCost: amount })

  if (BASIS_SLOTS.has(slot.slotId) && !typed) {
    return slot.selectedItems.map(item => {
      const rate = rateOf(item, passport)
      const c = itemCost(slot.slotId, item, rate, pax)
      if (c.perPerson > 0) return perPerson(item.name, rate)
      return c.basis === 'per_unit'
        ? { item: item.name, basis: 'per_unit' as const, unitCost: rate, quantity: c.quantity, netCost: c.group }
        : perGroup(item.name, c.group)
    })
  }
  const def = SLOT_DEFINITIONS.find(d => d.slotId === slot.slotId)
  if (def?.bucket === 'group') {
    if (!customAmountSold(slot.slotId, config.withGuide)) {
      return soldItems(slot, config.withGuide).map(item => perGroup(item.name, rateOf(item, passport)))
    }
    if (typed) return [perGroup('Typed amount', slot.customAmount)]
    return slot.selectedItems.map(item => perGroup(item.name, rateOf(item, passport)))
  }
  if (def?.bucket === 'per_person') {
    if (typed) return [perPerson('Typed amount', slot.customAmount)]
    const items = soldStayItems(slot.slotId, slot.selectedItems, pax)
    return items.map(item => perPerson(item.name, rateOf(item, passport)))
  }
  return []
}

export interface CostSheetInput {
  days: GridDay[]
  config: GridConfig
  totals: GridTotals
  /** The travelling guide's bed, meals and seats, as one group cost (rates' currency). */
  throughoutGroupExtraEur?: number
  quoteNumber?: string | null
  /** B2B: cost and markup adjustment at each group size (b2b-rate-sheet gridSheetCosts). */
  sizes?: Array<{ pax: number; totalCost: number; markupAdjustment?: number; onRequest?: true }> | null
}

export function buildCostSheet(input: CostSheetInput): CostSheet {
  const { days, config, totals } = input
  const rate = config.exchangeRate && config.exchangeRate > 0 ? config.exchangeRate : null
  const cv = (n: number) => (rate ? n * rate : n)
  const lines: CostLine[] = []

  const push = (base: Omit<CostLine, 'unitCost' | 'netCost' | 'markupPercent'> & { unitCost: number; netCost: number }) => {
    lines.push({
      ...base,
      unitCost: round2(cv(base.unitCost)),
      netCost: round2(cv(base.netCost)),
      markupPercent: lineMarkup(base.type, config),
    })
  }

  for (const day of days) {
    const date = config.startDate ? addDays(config.startDate, day.dayNumber - 1) : null
    for (const slot of day.slots) {
      const parts = slotCostParts(slot, config)
      const slotNet = parts.group + parts.perPerson * config.pax
      if (Math.abs(slotNet) < 0.005) continue
      const type = markupTypeOfSlot(slot.slotId)
      const service = SLOT_LABEL.get(slot.slotId) ?? slot.slotId
      const items = slotParts(slot, config)
      const itemsNet = items.reduce((sum, p) => sum + p.netCost, 0)
      const base = { day: day.dayNumber, date, city: day.city, type, service }
      if (items.length > 0 && Math.abs(itemsNet - slotNet) < 0.005) {
        for (const p of items) if (Math.abs(p.netCost) >= 0.005) push({ ...base, ...p })
      } else {
        // The items do not add up the calculator's way: one row with its figure.
        push({ ...base, item: items.map(p => p.item).join(', ') || service, basis: 'per_group', unitCost: slotNet, quantity: 1, netCost: slotNet })
      }
    }
  }

  const extra = input.throughoutGroupExtraEur ?? 0
  if (extra > 0) {
    push({ day: null, date: null, city: '', type: 'guide', service: 'Travelling guide', item: 'Bed, meals and seats', basis: 'per_group', unitCost: extra, quantity: 1, netCost: extra })
  }

  // What each child does not pay, by type of service: its own line at that type's markup.
  const party = childParty(config)
  if (party) {
    party.ages.forEach((age, i) => {
      const byType: Partial<Record<MarkupType, number>> = {}
      for (const day of days) {
        for (const slot of day.slots) {
          const amount = childReductions(slot, config, party)[i]
          if (amount) byType[markupTypeOfSlot(slot.slotId)] = (byType[markupTypeOfSlot(slot.slotId)] ?? 0) + amount
        }
      }
      for (const type of MARKUP_TYPES) {
        const amount = byType[type]
        if (!amount || Math.abs(amount) < 0.005) continue
        push({
          day: null, date: null, city: '', type,
          service: 'Child price',
          item: `Child ${i + 1}${age === null ? '' : ` (age ${age})`}: less for ${MARKUP_TYPE_LABELS[type].toLowerCase()}`,
          basis: 'per_child', unitCost: -amount, quantity: 1, netCost: -amount,
        })
      }
    })
  }

  const byType: CostTypeRow[] = MARKUP_TYPES
    .filter(type => lines.some(l => l.type === type))
    .map(type => ({
      type,
      label: MARKUP_TYPE_LABELS[type],
      netCost: round2(lines.filter(l => l.type === type).reduce((sum, l) => sum + l.netCost, 0)),
      markupPercent: lineMarkup(type, config),
    }))

  const general = lineMarkup('other', { marginPercent: config.marginPercent, markupByType: null })
  const sizes = input.sizes && input.sizes.length > 0
    ? input.sizes.map(s => ({
        pax: s.pax,
        ...(s.onRequest ? { onRequest: true as const } : {}),
        netCost: round2(cv(s.totalCost)),
        sellingPrice: round2(cv(s.totalCost * (1 + general / 100) + (s.markupAdjustment ?? 0))),
      }))
    : null

  const lastDay = days.reduce((max, d) => Math.max(max, d.dayNumber), 0)
  return {
    tripName: config.tourName?.trim() || 'Trip',
    quoteNumber: input.quoteNumber ?? config.itineraryCode ?? null,
    clientName: config.clientName?.trim() || '',
    startDate: config.startDate || null,
    endDate: config.startDate && lastDay > 0 ? addDays(config.startDate, lastDay - 1) : null,
    guests: config.pax,
    childAges: party ? party.ages : [],
    passport: config.passport === 'eu' ? 'EU' : 'Non-EU',
    guideLanguage: config.withGuide ? (config.guideLanguage || '') : 'No guide',
    currency: config.currency,
    exchangeRate: rate,
    generalMarkup: general,
    lines,
    byType,
    app: {
      netCost: round2(cv(totals.totalCost)),
      sellingPrice: round2(cv(totals.sellingPriceTotal)),
      pricePerPerson: round2(cv(totals.sellingPricePerPerson)),
    },
    sizes,
  }
}

/** The file's name: the trip's, safe for every system, and the day it was made. */
export function costSheetFileName(tripName: string, today: Date = new Date()): string {
  const base = tripName
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'trip'
  return `${base}-costs-${today.toISOString().slice(0, 10)}.xlsx`
}
