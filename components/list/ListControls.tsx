'use client'
// What every list page shares (Quotes, Bookings): status buttons with counts,
// the Table / Cards / Compact switch, and both choices kept on this browser.

import { useEffect, useState } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { LayoutGrid, List, Table2 } from 'lucide-react'
import { DEFAULT_PREFS, readPrefs, type ClientView, type ListPrefs } from '@/lib/clients/list-paging'

/** The view and page size of one list, remembered on this browser under `key`. */
export function useListPrefs(key: string): [ListPrefs, (change: Partial<ListPrefs>) => void] {
  const [prefs, setPrefs] = useState<ListPrefs>(DEFAULT_PREFS)
  useEffect(() => {
    try { setPrefs(readPrefs(localStorage.getItem(key))) } catch { /* private mode */ }
  }, [key])
  const change = (c: Partial<ListPrefs>) => {
    const next = { ...prefs, ...c }
    setPrefs(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* private mode */ }
  }
  return [prefs, change]
}

/** All, then each status with its count; a click shows only those. */
export function StatusButtons({ counts, value, onChange, what, labelOf }: {
  counts: Record<string, number>
  value: string
  onChange: (s: string) => void
  /** "quotes", "bookings": for screen readers. */
  what: string
  labelOf: (status: string) => string
}) {
  const { t } = useI18n()
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('Show {what} by status', { what: t(what) })}>
      {Object.entries(counts).map(([key, n]) => (
        <button key={key} type="button" onClick={() => onChange(key)} aria-pressed={value === key}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors ${
            value === key ? 'border-primary-600 bg-primary-50 font-medium text-primary-800' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'}`}>
          {key === 'all' ? t('All') : labelOf(key)}
          <span className={`tabular-nums ${value === key ? '' : 'text-gray-500'}`}>{n}</span>
        </button>
      ))}
    </div>
  )
}

export function ViewButtons({ view, onChange, what }: { view: ClientView; onChange: (v: ClientView) => void; what: string }) {
  const { t } = useI18n()
  return (
    <div className="inline-flex h-10 shrink-0 items-center rounded-lg border border-gray-300 bg-white p-0.5" role="group" aria-label={t('How {what} are shown', { what: t(what) })}>
      {([['table', msg('Table'), Table2], ['cards', msg('Cards'), LayoutGrid], ['compact', msg('Compact'), List]] as const).map(([v, label, Icon]) => (
        <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={view === v} title={t(label)} aria-label={t(label)}
          className={`inline-flex h-full items-center gap-1.5 rounded-md px-2.5 text-sm ${view === v ? 'bg-primary-50 font-medium text-primary-700' : 'text-gray-600 hover:bg-gray-50'}`}>
          <Icon className="h-4 w-4" aria-hidden /><span className="hidden lg:inline">{t(label)}</span>
        </button>
      ))}
    </div>
  )
}
