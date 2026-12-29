// ============================================
// One customer page, several versions: what the customer can switch between
// ============================================
// docs/plans/QUOTE-VERSIONS.md, stage 3. Each version keeps its own link, so
// its price, Accept, PDF and views stay its own; the page lists the others and
// opens them in place. A version joins the list once it has been SENT: a link
// made to preview a draft, or a draft staff are still working on, never shows.
//
// Service role on the customer's side: only what is in VersionOption leaves.

import type { SupabaseClient } from '@supabase/supabase-js'
import { openTripLinkToken } from '@/lib/trip-page/one-link'
import { missingStay } from './quote-prices'
import { linkIsLive, quotePageState, QUOTE_LINK_COLUMNS, type QuoteLinkRow } from './quote-link'
import { quotePriceRows } from './quote-travellers'
import { mainFingerprint } from './quote-variants'
import { isOpenQuote, readVariantChoices, variantLabels } from './variant-choices'

type Row = Record<string, unknown>

const COLUMNS =
  'id, client_id, status, selling_price, price_per_person, child_prices, currency, num_travelers, tier, valid_until, itinerary_id, created_at, variant_of, variant_choices, main_fingerprint, itineraries ( start_date, end_date )'

export interface VersionOption {
  /** Its own link's token: the page is /q/[token]. */
  token: string
  /** What it is beside the others: "Deluxe hotels, Spanish guide". */
  label: string
  total: number | null
  /** Null with children: each pays a different price. */
  perPerson: number | null
  currency: string
  current: boolean
}

export interface VersionSwitch {
  /** Every version the customer can choose now, the main quote first; [] when there is no other. */
  options: VersionOption[]
  /** The version they accepted, when it is not this one and its page still opens. */
  acceptedToken: string | null
}

export const NO_SWITCH: VersionSwitch = { options: [], acceptedToken: null }

/** The trip's quotes for the same customer, the main one first, then the oldest. */
export async function loadVersionRows(db: SupabaseClient, tenantId: string, quoteId: string): Promise<Row[]> {
  const read = async (column: 'id' | 'variant_of', value: string) => {
    const { data, error } = await db.from('b2c_quotes').select(COLUMNS).eq('tenant_id', tenantId).eq(column, value)
    if (error) throw new Error(error.message)
    return (data ?? []) as unknown as Row[]
  }
  const [quote] = await read('id', quoteId)
  if (!quote) return []
  const [main] = typeof quote.variant_of === 'string' ? await read('id', quote.variant_of) : [quote]
  if (!main) return [quote]
  const others = (await read('variant_of', String(main.id)))
    .sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')))
  // A version moved to another client is no longer this customer's to see.
  return [main, ...others].filter(q => q.id === quote.id || (q.client_id ?? null) === (quote.client_id ?? null))
}

/** Pure: the versions that can be read and accepted now, with their links. */
export function openVersions(rows: readonly Row[], links: readonly QuoteLinkRow[], currentId: string | null, now: Date): Array<{ row: Row; link: QuoteLinkRow }> {
  const main = rows.find(q => !q.variant_of)
  const fingerprint = main ? mainFingerprint(main) : null
  return rows.flatMap(row => {
    const link = links.find(l => l.quote_id === row.id && !l.hide_price && linkIsLive(l, now))
    if (!link || !isOpenQuote(row.status) || quotePageState(link, row, now) !== 'open') return []
    // The page they are on is theirs already, sent or handed over by "Copy link".
    if (row.id !== currentId) {
      if (row.status === 'draft') return []
      // Made from a main quote that has changed since: its difference in price means nothing.
      if (row.variant_of && fingerprint && row.main_fingerprint !== fingerprint) return []
    }
    return [{ row, link }]
  })
}

export async function loadLinks(db: SupabaseClient, tenantId: string, rows: readonly Row[]): Promise<QuoteLinkRow[]> {
  const { data, error } = await db.from('quote_links').select(QUOTE_LINK_COLUMNS)
    .eq('tenant_id', tenantId).in('quote_id', rows.map(r => String(r.id))).eq('hide_price', false).is('revoked_at', null)
  if (error) throw new Error(error.message)
  return (data ?? []) as unknown as QuoteLinkRow[]
}

const num = (v: unknown) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v))

/** The switch for the page of one quote. */
export async function loadVersionSwitch(db: SupabaseClient, tenantId: string, quoteId: string, now: Date): Promise<VersionSwitch> {
  const rows = await loadVersionRows(db, tenantId, quoteId)
  if (rows.length < 2) return NO_SWITCH
  const accepted = rows.find(r => r.status === 'accepted')
  if (accepted) {
    return { options: [], acceptedToken: accepted.id === quoteId ? null : await openTripLinkToken(db, tenantId, String(accepted.id), now) }
  }
  const readable = openVersions(rows, await loadLinks(db, tenantId, rows), quoteId, now)
  // A version whose hotel or ship has no price is not offered at that price.
  const missing = await Promise.all(readable.map(o => missingStay(db, tenantId, o.row)))
  const open = readable.filter((_, i) => !missing[i].missing)
  if (!open.some(o => o.row.id !== quoteId)) return NO_SWITCH
  // A page that is closed itself still names its own choices, to tell the rest apart.
  const named = rows.filter(r => r.id === quoteId || open.some(o => o.row === r))
  const labels = variantLabels(named.map(r => (r.variant_of ? readVariantChoices(r.variant_choices) : null)))
  return {
    acceptedToken: null,
    options: open.map(({ row, link }) => ({
      token: link.token,
      label: labels[named.indexOf(row)],
      total: num(row.selling_price),
      perPerson: quotePriceRows(row) ? null : num(row.price_per_person),
      currency: typeof row.currency === 'string' && row.currency ? row.currency : 'EUR',
      current: row.id === quoteId,
    })),
  }
}

/**
 * The trips whose messages the customer reads on this page. Each version is a
 * trip of its own with its own thread, and a question asked on one must still
 * be there when they switch. Only versions they were given; never throws.
 */
export async function versionThreads(db: SupabaseClient, tenantId: string, quoteId: string, itineraryId: string): Promise<string[]> {
  const rows = await loadVersionRows(db, tenantId, quoteId).catch(e => {
    console.error('Quote page, messages of the other versions:', (e as Error).message)
    return [] as Row[]
  })
  const given = rows.filter(r => r.status !== 'draft' && typeof r.itinerary_id === 'string').map(r => String(r.itinerary_id))
  return [...new Set([itineraryId, ...given])]
}
