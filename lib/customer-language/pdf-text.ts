// ============================================
// The customer quote PDF's own text, in one place
// ============================================
// What B2CQuotePDF prints beyond its fixed labels (./words.ts): the trip's
// name, the approved story, the notes, the lines the quote's helpers write.
// The PDF prints these through the translator, and the sender approves the
// same list (pdfSources), so nothing the PDF prints can be missed.

import { quotePartyText, quotePriceRows } from '@/lib/quotes/quote-travellers'
import { ownHotelsNote, readOwnHotels } from '@/lib/quotes/own-hotels'
import { variantNotes } from '@/lib/quotes/variant-choices'
import { saleLine } from '@/lib/promotions/sale'
import { formatMoney } from '@/lib/currency-totals'
import { NO_STANDARD_ITEMS, withStandard, type StandardItems } from '@/lib/customer-page/standard-lines'
import { DEFAULT_NOT_INCLUDED } from '@/lib/trip-page/story'
import type { PdfStory } from '@/lib/trip-page/pdf-story'

export interface PdfQuoteLike {
  num_travelers: number
  tier: string
  price_per_person: number
  child_prices?: unknown
  variant_choices?: unknown
  currency: string
  cost_breakdown: Record<string, number>
  sale?: unknown
  client_notes: string | null
  itineraries: { trip_name: string; own_hotels?: unknown } | null
}

export interface PdfText {
  tripName: string | null
  tier: string
  party: string | null
  story: PdfStory | null
  included: string[]
  /** The company's own lines for every trip. */
  standard: StandardItems
  ownHotels: string | null
  variants: Array<{ heading: string; text: string }>
  sale: string | null
  priceRows: Array<{ label: string; count: number; price: number }> | null
  clientNotes: string | null
}

export function pdfText(quote: PdfQuoteLike, story: PdfStory | null, standard: StandardItems = NO_STANDARD_ITEMS): PdfText {
  const money = (n: unknown) => formatMoney(n, quote.currency)
  return {
    tripName: quote.itineraries?.trip_name || null,
    tier: quote.tier ? quote.tier.charAt(0).toUpperCase() + quote.tier.slice(1) : '',
    party: quotePartyText(quote as never),
    story,
    // The categories the price covers, by name only.
    included: Object.entries(quote.cost_breakdown || {})
      .filter(([, value]) => Number(value) > 0)
      .map(([key]) => key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())),
    // With the usual items: "not included: drinks" alone would read as if flights were covered.
    standard: {
      included: standard.included,
      notIncluded: standard.notIncluded.length ? withStandard(DEFAULT_NOT_INCLUDED, standard.notIncluded) : [],
    },
    ownHotels: ownHotelsNote(readOwnHotels(quote.itineraries?.own_hotels)),
    variants: variantNotes(quote.variant_choices),
    sale: saleLine(quote, money),
    priceRows: quotePriceRows(quote as never),
    clientNotes: quote.client_notes?.trim() || null,
  }
}

/** Every sentence of the PDF's own text, each once, in reading order. */
export function pdfSources(text: PdfText): string[] {
  const out: string[] = []
  const add = (s: string | null | undefined) => {
    const v = (s ?? '').trim()
    if (v && !out.includes(v)) out.push(v)
  }
  add(text.tripName)
  add(text.tier)
  add(text.party)
  text.story?.opening?.forEach(add)
  for (const d of text.story?.days ?? []) { add(d.title); d.paragraphs.forEach(add) }
  text.included.forEach(add)
  add(text.ownHotels)
  for (const v of text.variants) { add(v.heading); add(v.text) }
  add(text.sale)
  text.priceRows?.forEach(r => add(r.label))
  for (const c of [...text.standard.included, ...text.standard.notIncluded]) { add(c.heading); add(c.text) }
  add(text.clientNotes)
  return out
}
