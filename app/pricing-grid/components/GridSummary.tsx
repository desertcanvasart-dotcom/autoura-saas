'use client'

import { Save, ExternalLink, Loader2, AlertTriangle, FileSpreadsheet, FileText, HardDrive, ChevronUp } from 'lucide-react'
import { useState } from 'react'
import type { GridTotals, GridConfig } from '../types'
import { convertAmount, shownMarkup } from '../lib/calculator'
import { getCurrencySymbol } from '@/lib/currency'
import { gridPartyText, gridPriceRows } from '../lib/children'
import MoreMenu, { type MenuItem } from './MoreMenu'

interface GridSummaryProps {
  totals: GridTotals
  config: GridConfig
  /** Throughout mode: nights whose chosen property has NO guide rate —
   *  shown amber above the summary, never a silent zero bed (B-item 3). */
  unpricedGuideBedDays?: number[]
  /** What to check about the children (lib/children). */
  childNotes?: string[]
  onSave?: () => void
  /** Download the trip's net costs as Excel; unset = not offered (viewers). */
  onDownloadCosts?: () => Promise<void>
  /** Save the same sheet to the company's Google Drive; unset = not connected, or not offered. */
  onSaveToDrive?: () => Promise<void>
  /** The sheet last saved to Google Drive on this visit. */
  driveSheetUrl?: string | null
  /** Said when the quote changed after that sheet was saved (lib/sheet-status). */
  driveSheetNote?: string | null
  isSaving?: boolean
  savedItineraryId?: string | null
  savedQuoteId?: string | null
  savedQuoteNumber?: string | null
  saveMessage?: string | null
  /** The selling total as last saved — the Update button shows the change. */
  savedSellingTotal?: number | null
}

export default function GridSummary({ totals, config, unpricedGuideBedDays = [], childNotes = [], onSave, onDownloadCosts, onSaveToDrive, driveSheetUrl = null, driveSheetNote = null, isSaving, savedItineraryId, savedQuoteId, savedQuoteNumber, saveMessage, savedSellingTotal = null }: GridSummaryProps) {
  const { currency } = config
  // With child prices: the adult's, each child's, the total.
  const priceRows = gridPriceRows(totals, config)
  const sym = getCurrencySymbol(currency)
  const fmt = (n: number) => n.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const cv = (n: number) => convertAmount(n, config.exchangeRate)

  const isB2B = config.clientType === 'b2b'
  const [downloading, setDownloading] = useState(false)
  const [savingToDrive, setSavingToDrive] = useState(false)

  // Determine the primary view link based on B2B/B2C
  const viewLink = isB2B && savedQuoteId
    ? `/quotes/b2b/${savedQuoteId}`
    : savedItineraryId
      ? `/itineraries/${savedItineraryId}`
      : null

  const viewLabel = isB2B && savedQuoteId
    ? `View B2B quote${savedQuoteNumber ? ` (${savedQuoteNumber})` : ''}`
    : 'View itinerary'

  // What a re-save would change: the selling total now vs as last saved.
  const priceDiff = savedItineraryId && savedSellingTotal != null
    ? Math.round((totals.sellingPriceTotal - savedSellingTotal) * 100) / 100
    : null
  const priceChanged = priceDiff !== null && Math.abs(priceDiff) >= 0.01

  const saveLabel = isSaving
    ? 'Saving...'
    : !savedItineraryId
      ? (isB2B ? 'Save as B2B Quote' : 'Save as Itinerary')
      : isB2B
        ? 'Update B2B Quote'
        : priceChanged
          ? `Update itinerary & quote (${priceDiff! > 0 ? '+' : '−'}${sym}${fmt(cv(Math.abs(priceDiff!)))})`
          : 'Update itinerary & quote'

  const run = async (work: () => Promise<void>, busy: (on: boolean) => void) => {
    busy(true)
    try { await work() } finally { busy(false) }
  }
  const more: MenuItem[] = [
    ...(!isB2B && savedQuoteId ? [{ label: `View quote${savedQuoteNumber ? ` ${savedQuoteNumber}` : ''}`, icon: <FileText className="h-4 w-4" />, href: `/quotes/b2c/${savedQuoteId}` }] : []),
    ...(onDownloadCosts ? [{ label: 'Download costs (Excel)', hint: 'Every net cost and markup, with formulas, for your own use', icon: <FileSpreadsheet className="h-4 w-4" />, off: downloading, onClick: () => void run(onDownloadCosts, setDownloading) }] : []),
    ...(onSaveToDrive ? [{ label: 'Save to Google Drive', hint: 'The same cost sheet, in your company\u2019s Google Drive', icon: <HardDrive className="h-4 w-4" />, off: savingToDrive, onClick: () => void run(onSaveToDrive, setSavingToDrive) }] : []),
  ]
  const link = 'inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100'

  return (
    // Sticky: the price and the save button stay in view while the days
    // scroll above them.
    <div className="sticky bottom-0 z-20 mt-6 rounded-xl border border-gray-300 bg-white shadow-lg [&>:first-child]:rounded-t-xl">
      {/* Throughout guide: unpriced bed nights — amber, never a silent zero
          bed (B-item 3). */}
      {unpricedGuideBedDays.length > 0 && (
        <div className="px-5 py-1.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-800">
          <AlertTriangle className="inline w-3.5 h-3.5 -mt-0.5 mr-1 text-amber-600" />{unpricedGuideBedDays.length} night{unpricedGuideBedDays.length === 1 ? '' : 's'} without a guide bed rate
          (day{unpricedGuideBedDays.length === 1 ? '' : 's'} {unpricedGuideBedDays.join(', ')}) — the throughout
          guide&rsquo;s bed is NOT in this total. Add &ldquo;Guide Bed / Night&rdquo; to those properties&rsquo; rate periods.
        </div>
      )}

      {childNotes.length > 0 && (
        <div role="status" className="px-5 py-1.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-800 space-y-0.5">
          {childNotes.map(n => (
            <p key={n}><AlertTriangle className="inline w-3.5 h-3.5 -mt-0.5 mr-1 text-amber-600" />{n}</p>
          ))}
        </div>
      )}

      {driveSheetNote && !savingToDrive && (
        <div role="status" className="px-5 py-1.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-800">
          <AlertTriangle className="inline w-3.5 h-3.5 -mt-0.5 mr-1 text-amber-600" />{driveSheetNote}
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 px-5 py-3">
        <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
          <SummaryCell label={`Selling price, ${gridPartyText(config)}`} value={cv(totals.sellingPriceTotal)} symbol={sym} strong />
          {priceRows
            ? priceRows.map((r, i) => <SummaryCell key={i} label={r.label} value={cv(r.price)} symbol={sym} />)
            : <SummaryCell label="Per person" value={cv(totals.sellingPricePerPerson)} symbol={sym} />}
          <SummaryCell label={`Cost (${sym}${fmt(cv(totals.costPerPerson))} ${priceRows ? 'per adult' : 'per person'})`} value={cv(totals.totalCost)} symbol={sym} quiet />
          <SummaryCell label={`Markup ${shownMarkup(totals, config)}%`} value={cv(totals.marginAmount)} symbol={sym} quiet bad={totals.marginAmount <= 0} />
        </div>

        {onSave && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {driveSheetUrl && !savingToDrive && (
              <a href={driveSheetUrl} target="_blank" rel="noopener noreferrer" className={link}>
                {driveSheetNote ? 'Open Google Sheet (out of date)' : 'Open Google Sheet'}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            )}
            {viewLink && <a href={viewLink} className={link}>{viewLabel}</a>}
            <MoreMenu label="More for this quote" up items={more} className={`${link} border border-gray-200`}>
              {downloading || savingToDrive
                ? <><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> {savingToDrive ? 'Saving to Google Drive' : 'Preparing the sheet'}</>
                : <>More <ChevronUp className="h-3.5 w-3.5" aria-hidden /></>}
            </MoreMenu>
            <button
              onClick={onSave}
              disabled={isSaving}
              className="flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700 disabled:opacity-50"
              title={priceChanged ? 'The price has changed since the last save' : undefined}
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
              {saveLabel}
            </button>
          </div>
        )}
      </div>

      {/* What is not saved yet, and what the last save did */}
      {((priceChanged && !isSaving) || saveMessage) && (
        <div role="status" className="flex flex-wrap items-center gap-x-4 rounded-b-xl border-t border-gray-100 px-5 py-1.5 text-xs">
          {priceChanged && !isSaving && <span className="font-medium text-amber-700">Price change not saved yet</span>}
          {saveMessage && <span className={`whitespace-pre-line font-medium ${saveMessage.includes('not created') ? 'text-amber-700' : 'text-green-700'}`}>{saveMessage}</span>}
        </div>
      )}
    </div>
  )
}

function SummaryCell({ label, value, symbol, strong, quiet, bad }: {
  label: string; value: number; symbol: string; strong?: boolean; quiet?: boolean; bad?: boolean
}) {
  return (
    <div>
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`tabular-nums ${strong ? 'text-xl font-semibold' : 'text-base'} ${bad ? 'text-red-600' : quiet ? 'text-gray-600' : 'text-gray-900'}`}>
        {symbol}{value.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </div>
    </div>
  )
}
