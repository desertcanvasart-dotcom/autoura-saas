// ============================================
// A partner's price list, by group size
// ============================================
// b2b_quotes.pricing_table: { "2": { pp, total }, "4": … }. A size no vehicle
// seats on some route has no price: it is kept on the list, on request, with
// its amounts at 0 so nothing that only knows prices can show one
// (lib/pricing/route-vehicles). Whatever shows or sums the list asks here.

import { msg } from '@/lib/i18n/core'

// A type, not an interface: it is stored as JSON.
export type PriceRow = { pp: number; total: number; on_request?: true }
export type PriceTable = Record<string, PriceRow>

export const ON_REQUEST = msg('On request')
export const onRequestRow = (): PriceRow => ({ pp: 0, total: 0, on_request: true })
export const isOnRequest = (row: unknown): boolean => (row as PriceRow | null | undefined)?.on_request === true

/** Every size on the list, smallest first. */
export const listedSizes = (table: PriceTable | null | undefined): number[] =>
  Object.keys(table ?? {}).map(Number).filter(n => !isNaN(n)).sort((a, b) => a - b)

/** The sizes with a price, smallest first. */
export const pricedSizes = (table: PriceTable | null | undefined): number[] =>
  listedSizes(table).filter(n => !isOnRequest(table![n]))
