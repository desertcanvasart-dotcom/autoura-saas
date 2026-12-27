// ============================================
// A chat's request, opened in the Pricing Grid
// ============================================
// Owner, 2026-12-27 (docs/plans/CONVERSATIONAL-CRM.md, phase 5): what a person
// confirmed on the request card fills the quote. A suggestion nobody confirmed
// never does. A website request keeps its tour and its days; where the card
// says something else about the dates or the travellers, the card is newer
// and wins. Pure.

import { cleanChildAges, type ChildAge } from '@/lib/pricing/child-price'
import type { QuoteStart } from '@/lib/publish/quote-from-enquiry'
import { CARD_FIELDS, showValue, type CardEntries, type CardField, type CardValue } from './fields'

export interface RequestQuoteStart extends Omit<QuoteStart, 'enquiryId'> {
  enquiryId: string | null
  nationality: string | null
  /** How many days to open the grid with, when the request names no tour. */
  dayCount: number | null
  /** The city of every one of those days, when the trip has only one. */
  onlyCity: string | null
  /** What the customer asked for, in words, kept with the trip. */
  requestText: string | null
  /** What they want to see or do: checked against the quote. */
  interests: string[]
  /** Suggestions still waiting on the card, which are not in the quote. */
  unconfirmed: string[]
}

const MAX_DAYS = 60
const DAY = 86_400_000

const EMPTY: Omit<QuoteStart, 'enquiryId'> = {
  reference: null, clientId: null, startDate: null, pax: null, childAges: [], tourTitle: null, tour: null, packageType: null, days: [],
}

export function requestQuoteStart(input: {
  clientId: string | null
  details: CardEntries
  suggested: CardEntries
  /** The website request behind the case, when there is one. */
  enquiry: QuoteStart | null
}): RequestQuoteStart {
  const { details, suggested, enquiry } = input
  const get = <T extends CardValue>(k: CardField) => (details[k]?.value ?? null) as T | null
  const base = enquiry ?? { ...EMPTY, enquiryId: null }

  const adults = get<number>('adults')
  const ages = get<number[]>('child_ages') ?? []
  const children = get<number>('children') ?? (ages.length || null)
  // Children alone do not say how many travel: the adults are needed.
  const party = adults !== null ? adults + (children ?? 0) : null
  // An age for each child. Not one for each: not known, which pays the adult
  // price and is shown to staff (lib/publish/quote-from-enquiry).
  const childAges: ChildAge[] = Array.from({ length: children ?? 0 }, (_, i) => (ages.length === children ? ages[i] : null))

  const start = get<string>('start_date')
  const end = get<string>('end_date')
  const span = start && end ? Math.round((Date.parse(end) - Date.parse(start)) / DAY) + 1 : null
  const days = span && span > 0 ? span : get<number>('days')
  const cities = get<string[]>('cities') ?? []

  const lines = CARD_FIELDS.flatMap(f => (details[f.key] ? [`${f.label}: ${showValue(f.key, details[f.key]!.value)}`] : []))
  return {
    ...base,
    clientId: input.clientId ?? base.clientId,
    startDate: start ?? base.startDate,
    ...(party ? { pax: party, childAges: cleanChildAges(childAges, party) } : {}),
    nationality: get<string>('nationality'),
    dayCount: base.days.length === 0 && days && days <= MAX_DAYS ? days : null,
    onlyCity: cities.length === 1 ? cities[0] : null,
    requestText: lines.length ? lines.join('\n') : null,
    interests: get<string[]>('interests') ?? [],
    unconfirmed: CARD_FIELDS.filter(f => suggested[f.key]).map(f => f.label),
  }
}
