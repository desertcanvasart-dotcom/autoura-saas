// ============================================
// Quotes lists: how they are shown (owner, 2026-12-30)
// ============================================
// Table (the default), Cards or Compact, for the B2C and B2B quotes alike.
// The view and page size are kept on this browser, as on the Clients page.

import { readPrefs, type ListPrefs } from '@/lib/clients/list-paging'

export const QUOTE_LIST_KEY = 'autoura.quotes.list'

export const readQuoteListPrefs = (): ListPrefs => {
  try { return readPrefs(localStorage.getItem(QUOTE_LIST_KEY)) } catch { return readPrefs(null) }
}

export const saveQuoteListPrefs = (prefs: ListPrefs): void => {
  try { localStorage.setItem(QUOTE_LIST_KEY, JSON.stringify(prefs)) } catch { /* private mode */ }
}

const amount = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** "EUR 1,021.50": always two decimals, so prices line up. A price not there is null, never 0 or infinity. */
export function quoteMoney(value: unknown, currency: string): string | null {
  const n = amount(value)
  return n === null ? null : `${currency} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
