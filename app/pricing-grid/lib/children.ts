// ============================================
// The children in the Quote Builder
// ============================================
// docs/plans/CHILD-PRICES.md, stage A part 3. config.pax is everyone and
// config.childAges the children among them, so cars and shared costs never
// depend on who is a child. An amount typed for a child is kept by the child's
// place in the list: when a child leaves, the amounts of the others move with them.

import { ENGLISH, type Words } from '@/lib/i18n/core'
import type { GridConfig, GridDay, GridTotals } from '../types'
import { childParty, cleanChildAges, roomNeedsCheck, type ChildAge } from '@/lib/pricing/child-price'
import { childLabel, partyText, quotePriceRows, type PriceRow } from '@/lib/quotes/quote-travellers'

type Party = Pick<GridConfig, 'pax' | 'childAges'>

export const MAX_TRAVELLERS = 50

/** The adults and children boxes; a new child has no age yet. */
export function setTravellers(config: Party, next: { adults?: number; children?: number }): { pax: number; childAges: ChildAge[] } {
  const ages = cleanChildAges(config.childAges, config.pax)
  const adults = Math.max(1, Math.min(MAX_TRAVELLERS, Math.floor(next.adults ?? config.pax - ages.length) || 1))
  const children = Math.max(0, Math.floor(next.children ?? ages.length) || 0)
  return { pax: adults + children, childAges: Array.from({ length: children }, (_, i) => ages[i] ?? null) }
}

export function removeChild(config: Party, index: number): { pax: number; childAges: ChildAge[] } {
  const ages = cleanChildAges(config.childAges, config.pax)
  return { pax: config.pax - 1, childAges: ages.filter((_, i) => i !== index) }
}

/** Typed child amounts for the children who stay: `keep` holds their old places. */
export function keepChildAmounts(days: GridDay[], keep: number[]): GridDay[] {
  const kept = <T extends { childAmounts?: Array<number | null> }>(holder: T): T => {
    if (!holder.childAmounts) return holder
    const { childAmounts, ...rest } = holder
    const next = keep.map(i => childAmounts[i] ?? null)
    return (next.some(v => v !== null) ? { ...rest, childAmounts: next } : rest) as T
  }
  return days.map(d => ({ ...d, slots: d.slots.map(s => ({ ...kept(s), selectedItems: s.selectedItems.map(kept) })) }))
}

/** A child's typed amount, or back to the rules (null). */
export function withChildAmount(amounts: Array<number | null> | undefined, index: number, amount: number | null): Array<number | null> | undefined {
  const next = Array.from({ length: Math.max(amounts?.length ?? 0, index + 1) }, (_, i) => (i === index ? amount : amounts?.[i] ?? null))
  return next.some(v => v !== null) ? next : undefined
}

/** "3 pax", or "2 adults, 1 child (7)". */
export function gridPartyText(config: Party): string {
  const ages = cleanChildAges(config.childAges, config.pax)
  return ages.length === 0 ? `${config.pax} pax` : partyText(config.pax - ages.length, ages)
}

/** "Child (7)"; with more than one, "Child 2 (7)". */
export function childName(ages: ChildAge[], index: number): string {
  return childLabel(ages[index], ages.length > 1 ? `Child ${index + 1}` : 'Child')
}

/** What each traveller pays; null without child prices. */
export function gridPriceRows(totals: GridTotals, config: GridConfig): PriceRow[] | null {
  return totals.children ? quotePriceRows({ num_travelers: config.pax, price_per_person: totals.sellingPricePerPerson, child_prices: totals.children }) : null
}

const MENTIONS_CHILDREN = /\b(child(ren)?|kids?|bab(y|ies)|infants?|toddlers?|niñ[oa]s?|hij[oa]s?)\b|\bbeb[eé]/i

/** Pasted text gives a number of people, not who is a child. */
export function pastedChildrenNote(text: string, hadChildren: boolean, { t }: Words = ENGLISH): string | null {
  return hadChildren || MENTIONS_CHILDREN.test(text)
    ? t('Children: the text was read as a number of travellers only. Check Adults and Children at the top, with each child’s age.')
    : null
}

/** What staff should check about the children, in words. */
export function childNotes(config: GridConfig, days: GridDay[], { t }: Words = ENGLISH): string[] {
  const ages = cleanChildAges(config.childAges, config.pax)
  if (ages.length === 0) return []
  const party = childParty(config)
  if (!party) return [t('Partner quotes use the adult price for children.')]
  const notes: string[] = []
  const missing = ages.filter(a => a === null).length
  if (missing > 0) {
    notes.push(missing === 1
      ? (ages.length === 1 ? t('The child has no age, so pays the adult price. Add the age at the top.') : t('One child has no age, so pays the adult price. Add the age at the top.'))
      : t('{count} children have no age, so they pay the adult price. Add their ages at the top.', { count: missing }))
  }
  const sleeps = days.some(d => d.slots.some(s => (s.slotId === 'accommodation' || s.slotId === 'cruise') && (s.selectedItems.length > 0 || s.customAmount > 0)))
  if (sleeps && roomNeedsCheck(ages, config.pax, party.rules)) {
    notes.push(t('Check the rooms: many hotels and ships allow only one child per two adults at a child price. You can type a child’s price under the hotel or cruise.'))
  }
  return notes
}
