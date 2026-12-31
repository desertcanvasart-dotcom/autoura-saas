'use client'

// The agency's day blocks (Settings → Day blocks), offered in the Grid: pick
// one to add a day from it, or to lay it onto a day already there.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Blocks } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { nightLabel } from '@/lib/day-blocks/blocks'
import type { GridBlock } from '@/lib/day-blocks/grid-apply'
import { searchMatches } from '@/app/pricing-grid/lib/option-filters'

interface BlockPickerProps {
  blocks: GridBlock[]
  onPick: (block: GridBlock) => void
  label: string
  title?: string
  disabled?: boolean
  /** Small, for a day's header. */
  compact?: boolean
  /** The block the day is already built from: shown as its code (a badge,
   *  not the "use a block" icon) and marked in the list. */
  current?: string | null
}

const blockWords = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)

/** Does a search find this block? Its code, name, cities and shorthand, word
 *  by word, with the code's parts read as words of their own. A code part is
 *  short for a longer word, so "aswan" finds the code's "ASW" as well. */
export function blockMatches(b: Pick<GridBlock, 'code' | 'name' | 'city' | 'to_city' | 'shorthand'>, query: string): boolean {
  const text = [b.code, b.name, b.city, b.to_city, ...(b.shorthand ?? [])].filter(Boolean).join(' ')
  if (searchMatches(text, query)) return true
  const have = blockWords(text)
  const want = blockWords(query)
  return want.length > 0 && want.every(w => have.some(h => h.startsWith(w) || (h.length >= 3 && w.startsWith(h))))
}

export default function BlockPicker({ blocks, onPick, label, title, disabled, compact, current }: BlockPickerProps) {
  const { t, tn } = useI18n()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const shown = useMemo(() => {
    const q = query.trim()
    if (!q) return blocks
    // Word by word, as the grid's option search: "aswan abu simbel", "abs road"
    // or the start of a code ("ASW-ABS") all find ASW-ABS-ROAD. It took only an
    // exact piece of one field, so "ASWAN-ABS-ROAD" found nothing (2026-12-06).
    return blocks.filter(b => blockMatches(b, q))
  }, [blocks, query])

  return (
    <div ref={box} className="relative" onClick={e => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        disabled={disabled || blocks.length === 0}
        title={blocks.length === 0 ? t('No day blocks yet: add them in Settings → Day blocks') : title}
        className={compact && current
          ? 'flex items-center gap-1 px-1.5 py-0.5 text-xs font-mono font-medium text-green-800 bg-green-50 border border-green-200 rounded-md hover:bg-green-100 transition-colors disabled:opacity-40 whitespace-nowrap'
          : compact
            ? 'flex items-center gap-1 p-1.5 text-gray-400 hover:text-green-700 rounded-md hover:bg-green-50 transition-colors disabled:opacity-40'
            : 'flex items-center gap-1 px-2.5 py-1.5 text-sm font-medium border border-gray-300 text-gray-700 rounded-lg hover:border-green-500 hover:text-green-700 transition-colors disabled:opacity-40 whitespace-nowrap'}
      >
        <Blocks className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        {compact ? (current ?? null) : label}
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-[min(22rem,calc(100vw-2rem))] bg-white border border-gray-200 rounded-lg shadow-lg">
          <div className="p-2 border-b border-gray-100">
            <input
              autoFocus
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={t('Search blocks: code, name, city, shorthand')}
              aria-label={t('Search day blocks')}
              className="w-full px-2.5 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-green-200"
            />
          </div>
          <ul className="max-h-80 overflow-y-auto py-1">
            {shown.map(b => (
              <li key={b.code}>
                <button
                  type="button"
                  onClick={() => { onPick(b); setOpen(false); setQuery('') }}
                  className={`w-full text-left px-3 py-2 hover:bg-green-50 ${b.code === current ? 'bg-green-50/70' : ''}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs px-1 py-0.5 bg-gray-100 rounded text-gray-600">{b.code}</span>
                    <span className="text-sm text-gray-900 truncate">{b.name}</span>
                    {b.code === current && <span className="ml-auto shrink-0 text-xs font-medium text-green-700">{t('This day')}</span>}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {b.city ?? t('Any city')}{b.to_city && b.to_city !== b.city ? ` → ${b.to_city}` : ''} · {nightLabel(b, { t, tn })}
                  </div>
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="px-3 py-2 text-sm text-gray-500">{t('No block matches “{query}”. Try a word of its name or city, or the start of its code.', { query: query.trim() })}</li>}
          </ul>
        </div>
      )}
    </div>
  )
}
