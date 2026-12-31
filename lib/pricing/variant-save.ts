// ============================================
// Saving another version of a quote from the Quote Builder
// ============================================
// docs/plans/QUOTE-VERSIONS.md. The first save links the new quote to the main
// one; it is checked here before anything is written. A later save finds the
// link on the quote, and keeps its differences and prices in step.

import { ENGLISH, type TripWords } from '@/lib/i18n/core'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadQuoteGroup, type QuoteGroup, type Variant } from '@/lib/quotes/quote-variants'
import { isOpenQuote, MAX_VARIANTS, readVariantChoices, variantKey, variantName, withStart, type VariantChoices } from '@/lib/quotes/variant-choices'
import { findOpenGridQuote } from './grid-quote-sync'
import { readMainLines, type MainLines } from './main-prices'

export interface VariantSave {
  main: { id: string; number: string; itineraryId: string | null }
  choices: VariantChoices
  /** The main quote as staff saw it: one changed since is out of date at once. */
  fingerprint: string
  /** Saved for the first time (or made again), not edited. */
  making: boolean
  /** Closed versions that give up their place to this one. */
  unlink: string[]
  /** The main quote is still as it was when this version was made. */
  inStep: boolean
}

const SERVICE_COLUMNS =
  'id, itinerary_day_id, service_type, service_name, description, notes, quantity, unit_cost, total_cost, rate_eur, rate_non_eur, rate_id, child_costs, supplier_currency, supplier_cost_original, exchange_rate_used'

type Config = Record<string, unknown> & { clientType?: string; itineraryId?: string | null; startDate?: string | null }
export type VariantSaveResult = { variant: VariantSave | null } | { refuse: string }

/** Which closed versions make way for a new one; null = the group is full of open ones. */
export function placesToFree(group: QuoteGroup, replaced: Variant | null): string[] | null {
  // The one being made again: an open one is saved over, a closed one steps aside.
  const unlink = replaced && !isOpenQuote(replaced.status) ? [replaced.id] : []
  const taken = group.variants.length - unlink.length - (replaced && isOpenQuote(replaced.status) ? 1 : 0)
  if (taken < MAX_VARIANTS) return unlink
  const closed = group.variants.find(v => !isOpenQuote(v.status) && v.status !== 'accepted' && !unlink.includes(v.id))
  return closed ? [...unlink, closed.id] : null
}

export async function variantForSave(db: SupabaseClient, tenantId: string, config: Config, { t, day }: TripWords = ENGLISH): Promise<VariantSaveResult> {
  // A tab opened before versions had choices sends withoutHotelsOf.
  const old = config.withoutHotelsOf as Record<string, unknown> | null | undefined
  const asked = (config.variantOf ?? (old ? { ...old, choices: { hotels: 'without' } } : null)) as Record<string, unknown> | null

  if (asked) {
    if (config.clientType !== 'b2c') return { refuse: t('Other versions are for customer quotes only.') }
    if (!readVariantChoices(asked.choices)) return { refuse: t('This version does not say what is different from the main quote.') }
    const mainId = String(asked.quoteId ?? '')
    const group = await loadQuoteGroup(db, tenantId, mainId)
    if (!group || group.main.id !== mainId || !group.canMake) {
      return { refuse: t('The main quote is closed or no longer there, so another version cannot be made from it.') }
    }
    const { number } = group.main
    // The start date as it is saved now, against the main quote's.
    const choices = withStart(readVariantChoices(asked.choices), config.startDate, group.main.start)
    if (!choices) return { refuse: t('This version starts on the same day as {number}, and nothing else is different. Choose another date, or what else is different.', { number }) }
    const same = group.variants.find(v => variantKey(v.choices) === variantKey(choices)) ?? null
    // Made meanwhile by somebody else, or this tab would write over another trip.
    if ((same?.itineraryId ?? null) !== (config.itineraryId ?? null)) {
      return {
        refuse: same
          ? t('{number} already has this version ({name}): {other}. Open {number} and make it again from there.', { number, name: variantName(choices, t, day), other: same.number })
          : t('The version you were making again was deleted. Open {number} and make it again from there.', { number }),
      }
    }
    const unlink = placesToFree(group, same)
    if (!unlink) return { refuse: t('{number} already has {max} other versions. Delete one of them first.', { number, max: MAX_VARIANTS }) }
    const fingerprint = String(asked.fingerprint ?? '')
    return { variant: { main: group.main, choices, fingerprint, making: true, unlink, inStep: fingerprint === group.fingerprint } }
  }

  if (config.clientType !== 'b2c' || !config.itineraryId) return { variant: null }
  const open = await findOpenGridQuote(db, String(config.itineraryId))
  const group = open ? await loadQuoteGroup(db, tenantId, open.id) : null
  const mine = group?.variants.find(v => v.id === open!.id)
  if (!group || !mine) return { variant: null }
  const choices = withStart(mine.choices, config.startDate, group.main.start)
  if (!choices) return { refuse: t('{number} would start on the same day as {main}, with nothing else different. Choose another date.', { number: mine.number, main: group.main.number }) }
  return { variant: { main: group.main, choices, fingerprint: '', making: false, unlink: [], inStep: !mine.outOfDate } }
}

/** The main trip's lines, whose prices this version keeps where nothing
 *  changed. None when the main quote moved on, or the version has other dates:
 *  then every line is at today's rates, as on any other save. */
export async function mainLinesFor(db: SupabaseClient, tenantId: string, variant: VariantSave, startDate: string, pax: number): Promise<MainLines | null> {
  if (!variant.inStep || !variant.main.itineraryId) return null
  const { data: trip, error } = await db.from('itineraries').select('start_date').eq('id', variant.main.itineraryId).eq('tenant_id', tenantId).maybeSingle()
  if (error) throw error
  if (!trip || trip.start_date !== startDate) return null
  const { data: days, error: daysError } = await db.from('itinerary_days').select('id, day_number').eq('itinerary_id', variant.main.itineraryId)
  if (daysError) throw daysError
  if (!days?.length) return null
  const { data: services, error: servicesError } = await db.from('itinerary_services').select(SERVICE_COLUMNS).in('itinerary_day_id', days.map(d => d.id))
  if (servicesError) throw servicesError
  return readMainLines(days, services ?? [], pax)
}
