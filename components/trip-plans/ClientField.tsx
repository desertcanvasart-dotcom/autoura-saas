'use client'

// The client a trip plan is for: search, pick, or change. Used by the plan's
// editor and by New plan. A name that is not one of the company's clients yet
// is kept as typed (id null): the plan, and the trip priced from it, carry it.

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Search, X } from 'lucide-react'

import { useI18n } from '@/components/i18n/LanguageProvider'

export interface PlanClient { id: string | null; name: string | null }
interface ClientHit { id: string; full_name: string | null; email: string | null }
const input = 'w-full h-9 px-3 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none'

/** The typed name as it is kept, or '' when there is nothing to keep. */
export const typedName = (q: string): string => q.replace(/\s+/g, ' ').trim().slice(0, 200)

export default function ClientField({ value, onChange, disabled }: { value: PlanClient | null; onChange: (c: PlanClient | null) => void; disabled?: boolean }) {
  const { t } = useI18n()
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<ClientHit[]>([])
  const [focused, setFocused] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); return }
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      fetch(`/api/clients?search=${encodeURIComponent(q.trim())}&limit=6`, { signal: ctrl.signal })
        .then(r => r.json())
        .then(j => setHits(Array.isArray(j?.clients) ? j.clients : []))
        .catch(() => {})
    }, 200)
    return () => { clearTimeout(timer); ctrl.abort() }
  }, [q])
  const take = (c: PlanClient) => { onChange(c); setQ(''); setHits([]); setFocused(false) }
  // A name typed and left without picking a client is still the customer's name.
  const keepTyped = () => { const name = typedName(q); if (name) take({ id: null, name }) }
  if (value) {
    return (
      <div>
        <span className="block text-xs font-medium text-gray-600 mb-1">{t('Client')}</span>
        <div className="flex items-center gap-2 h-9 px-3 text-sm border border-gray-200 rounded-lg bg-gray-50">
          {value.id
            ? <Link href={`/clients/${value.id}`} className="flex-1 truncate text-primary-700 hover:underline">{value.name || t('Client')}</Link>
            : <span className="flex-1 truncate text-gray-900" title={t('A name only: not one of your clients yet')}>{value.name}</span>}
          {!disabled && <button onClick={() => onChange(null)} aria-label={t('Change client')} className="text-gray-400 hover:text-gray-700"><X className="w-4 h-4" /></button>}
        </div>
      </div>
    )
  }
  const name = typedName(q)
  return (
    <div ref={box} className="relative" onBlur={e => { if (!box.current?.contains(e.relatedTarget as Node)) { setFocused(false); keepTyped() } }}>
      <span className="block text-xs font-medium text-gray-600 mb-1">{t('Client')}</span>
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input value={q} disabled={disabled} onFocus={() => setFocused(true)} onChange={e => setQ(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); keepTyped() } }}
          placeholder={t('Search a client or type a name')} className={`${input} pl-8`} />
      </div>
      {focused && name.length >= 2 && (
        // Mouse-down keeps the box focused, so a click picks before the typed name is kept.
        <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg py-1" onMouseDown={e => e.preventDefault()}>
          {hits.map(h => (
            <button key={h.id} onClick={() => take({ id: h.id, name: h.full_name })}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-50">
              {h.full_name || h.email || t('Client')}{h.email && h.full_name ? <span className="text-xs text-gray-400"> · {h.email}</span> : null}
            </button>
          ))}
          <button onClick={keepTyped} className={`w-full text-left px-3 py-1.5 text-sm hover:bg-gray-50 ${hits.length ? 'border-t border-gray-100' : ''}`}>
            {t('Use the name “{name}”', { name })}<span className="block text-xs text-gray-400">{t('Not one of your clients yet')}</span>
          </button>
        </div>
      )}
    </div>
  )
}
