// ============================================
// Is the Google Sheet still what the Quote Builder shows?
// ============================================
// A cost sheet saved to Google Drive is a copy: a line added afterwards is not
// in it, and its totals no longer match the screen (operator, 2026-12-16: a
// dinner transfer added minutes after the sheet was saved). What went into the
// sheet is remembered with its link and compared with the trip now; putting
// the trip back as it was makes the sheet current again.
//
// Pure and small: the sheet itself (./cost-sheet) loads only on click.

import { ENGLISH, type TripWords } from '@/lib/i18n/core'
import type { GridConfig, GridDay, GridTotals } from '../types'

export interface SavedSheet {
  url: string
  /** What the sheet was made from (sheetFingerprint). */
  fingerprint: string
  /** Its net cost, in the currency it was shown in. */
  netCost: number
  currency: string
}

const round2 = (n: number) => Math.round(n * 100) / 100
/** The net cost as shown: in the quote's currency. */
const shownNet = (config: GridConfig, totals: GridTotals) =>
  round2(totals.totalCost * (config.exchangeRate && config.exchangeRate > 0 ? config.exchangeRate : 1))

/** Everything the sheet shows that a change on screen can alter. Saving the
 *  trip (its codes, its quote number) does not make a sheet out of date. */
export function sheetFingerprint(days: readonly GridDay[], config: GridConfig, totals: GridTotals): string {
  return JSON.stringify([
    days.map(d => [d.dayNumber, d.city, d.slots
      .filter(s => s.selectedItems.length > 0 || s.customAmount > 0)
      .map(s => [s.slotId, s.customAmount, s.selectedItems.map(i => [i.name, config.passport === 'eu' ? i.rateEur : i.rateNonEur])])]),
    config.startDate, config.pax, config.passport, config.withGuide, config.guideLanguage ?? null,
    config.currency, config.marginPercent, config.markupByType ?? null,
    shownNet(config, totals), round2(totals.sellingPriceTotal),
  ])
}

export function savedSheet(url: string, days: readonly GridDay[], config: GridConfig, totals: GridTotals): SavedSheet {
  return { url, fingerprint: sheetFingerprint(days, config, totals), netCost: shownNet(config, totals), currency: config.currency }
}

/** What to say when the trip has changed since the sheet was saved; null = it is current. */
export function sheetOutOfDate(sheet: SavedSheet | null, days: readonly GridDay[], config: GridConfig, totals: GridTotals, words: TripWords = ENGLISH): string | null {
  const { t } = words
  if (!sheet || sheet.fingerprint === sheetFingerprint(days, config, totals)) return null
  const now = shownNet(config, totals)
  const money = (n: number) => words.money ? words.money(n, config.currency) : `${config.currency} ${n.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const costs = sheet.currency === config.currency && sheet.netCost !== now
    ? t('Its net cost is {before}; the quote\'s is now {now}.', { before: money(sheet.netCost), now: money(now) })
    : ''
  return [t('The Google Sheet is out of date: the quote changed after it was saved.'), costs, t('Save to Google Drive again for a new one.')].filter(Boolean).join(' ')
}
