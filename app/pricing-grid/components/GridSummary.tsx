'use client'

import { Save, ExternalLink, Loader2, AlertTriangle, FileSpreadsheet, FileText, HardDrive, ChevronUp } from 'lucide-react'
import { useState } from 'react'
import { useGridWords } from '@/app/pricing-grid/useGridWords'
import type { GridTotals, GridConfig } from '../types'
import { convertAmount, shownMarkup } from '../lib/calculator'
import { gridPriceRows } from '../lib/children'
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
  /** The last save left something undone. */
  saveWarns?: boolean
  /** The selling total as last saved — the Update button shows the change. */
  savedSellingTotal?: number | null
}

export default function GridSummary({ totals, config, unpricedGuideBedDays = [], childNotes = [], onSave, onDownloadCosts, onSaveToDrive, driveSheetUrl = null, driveSheetNote = null, isSaving, savedItineraryId, savedQuoteId, savedQuoteNumber, saveMessage, saveWarns = false, savedSellingTotal = null }: GridSummaryProps) {
  const { t, tn, priceLabel, gridPrice, partyOf } = useGridWords()
  const { currency } = config
  // With child prices: the adult's, each child's, the total.
  const priceRows = gridPriceRows(totals, config)
  const shown = (n: number) => gridPrice(convertAmount(n, config.exchangeRate), currency)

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
    ? `${t('View B2B quote')}${savedQuoteNumber ? ` (${savedQuoteNumber})` : ''}`
    : t('View itinerary')

  // What a re-save would change: the selling total now vs as last saved.
  const priceDiff = savedItineraryId && savedSellingTotal != null
    ? Math.round((totals.sellingPriceTotal - savedSellingTotal) * 100) / 100
    : null
  const priceChanged = priceDiff !== null && Math.abs(priceDiff) >= 0.01

  const saveLabel = isSaving
    ? t('Saving...')
    : !savedItineraryId
      ? (isB2B ? t('Save as B2B Quote') : t('Save as Itinerary'))
      : isB2B
        ? t('Update B2B Quote')
        : priceChanged
          ? `${t('Update itinerary & quote')} (${priceDiff! > 0 ? '+' : '−'}${shown(Math.abs(priceDiff!))})`
          : t('Update itinerary & quote')

  const run = async (work: () => Promise<void>, busy: (on: boolean) => void) => {
    busy(true)
    try { await work() } finally { busy(false) }
  }
  const more: MenuItem[] = [
    ...(!isB2B && savedQuoteId ? [{ label: `${t('View quote')}${savedQuoteNumber ? ` ${savedQuoteNumber}` : ''}`, icon: <FileText className="h-4 w-4" />, href: `/quotes/b2c/${savedQuoteId}` }] : []),
    ...(onDownloadCosts ? [{ label: t('Download costs (Excel)'), hint: t('Every net cost and markup, with formulas, for your own use'), icon: <FileSpreadsheet className="h-4 w-4" />, off: downloading, onClick: () => void run(onDownloadCosts, setDownloading) }] : []),
    ...(onSaveToDrive ? [{ label: t('Save to Google Drive'), hint: t('The same cost sheet, in your company’s Google Drive'), icon: <HardDrive className="h-4 w-4" />, off: savingToDrive, onClick: () => void run(onSaveToDrive, setSavingToDrive) }] : []),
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
          <AlertTriangle className="inline w-3.5 h-3.5 -mt-0.5 mr-1 text-amber-600" />{tn(unpricedGuideBedDays.length, {
            one: '{count} night without a guide bed rate (day {days}) — the throughout guide’s bed is NOT in this total. Add “Guide Bed / Night” to those properties’ rate periods.',
            other: '{count} nights without a guide bed rate (days {days}) — the throughout guide’s bed is NOT in this total. Add “Guide Bed / Night” to those properties’ rate periods.',
          }, { days: unpricedGuideBedDays.join(', ') })}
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
          <SummaryCell label={t('Selling price, {party}', { party: partyOf(config) })} value={shown(totals.sellingPriceTotal)} strong />
          {priceRows
            ? priceRows.map((r, i) => <SummaryCell key={i} label={priceLabel(r.label)} value={shown(r.price)} />)
            : <SummaryCell label={t('Per person')} value={shown(totals.sellingPricePerPerson)} />}
          <SummaryCell label={priceRows ? t('Cost ({price} per adult)', { price: shown(totals.costPerPerson) }) : t('Cost ({price} per person)', { price: shown(totals.costPerPerson) })} value={shown(totals.totalCost)} quiet />
          <SummaryCell label={t('Markup {percent}%', { percent: shownMarkup(totals, config) })} value={shown(totals.marginAmount)} quiet bad={totals.marginAmount <= 0} />
        </div>

        {onSave && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {driveSheetUrl && !savingToDrive && (
              <a href={driveSheetUrl} target="_blank" rel="noopener noreferrer" className={link}>
                {driveSheetNote ? t('Open Google Sheet (out of date)') : t('Open Google Sheet')}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            )}
            {viewLink && <a href={viewLink} className={link}>{viewLabel}</a>}
            <MoreMenu label={t('More for this quote')} up items={more} className={`${link} border border-gray-200`}>
              {downloading || savingToDrive
                ? <><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> {savingToDrive ? t('Saving to Google Drive') : t('Preparing the sheet')}</>
                : <>{t('More')} <ChevronUp className="h-3.5 w-3.5" aria-hidden /></>}
            </MoreMenu>
            <button
              onClick={onSave}
              disabled={isSaving}
              className="flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700 disabled:opacity-50"
              title={priceChanged ? t('The price has changed since the last save') : undefined}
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
          {priceChanged && !isSaving && <span className="font-medium text-amber-700">{t('Price change not saved yet')}</span>}
          {saveMessage && <span className={`whitespace-pre-line font-medium ${saveWarns ? 'text-amber-700' : 'text-green-700'}`}>{saveMessage}</span>}
        </div>
      )}
    </div>
  )
}

function SummaryCell({ label, value, strong, quiet, bad }: {
  label: string; value: string; strong?: boolean; quiet?: boolean; bad?: boolean
}) {
  return (
    <div>
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`tabular-nums ${strong ? 'text-xl font-semibold' : 'text-base'} ${bad ? 'text-red-600' : quiet ? 'text-gray-600' : 'text-gray-900'}`}>
        {value}
      </div>
    </div>
  )
}
