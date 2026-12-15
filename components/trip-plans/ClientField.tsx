'use client'

// The client a trip plan is for: search, pick, or change. Used by the plan's
// editor and by New plan.

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Search, X } from 'lucide-react'

interface ClientHit { id: string; full_name: string | null; email: string | null }
const input = 'w-full h-9 px-3 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none'

export default function ClientField({ value, onChange, disabled }: { value: { id: string; name: string | null } | null; onChange: (c: { id: string; name: string | null } | null) => void; disabled?: boolean }) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<ClientHit[]>([])
  const [focused, setFocused] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); return }
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      fetch(`/api/clients?search=${encodeURIComponent(q.trim())}&limit=6`, { signal: ctrl.signal })
        .then(r => r.json())
        .then(j => setHits(Array.isArray(j?.clients) ? j.clients : []))
        .catch(() => {})
    }, 200)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [q])
  if (value) {
    return (
      <div>
        <span className="block text-xs font-medium text-gray-600 mb-1">Client</span>
        <div className="flex items-center gap-2 h-9 px-3 text-sm border border-gray-200 rounded-lg bg-gray-50">
          <Link href={`/clients/${value.id}`} className="flex-1 truncate text-primary-700 hover:underline">{value.name || 'Client'}</Link>
          {!disabled && <button onClick={() => onChange(null)} aria-label="Change client" className="text-gray-400 hover:text-gray-700"><X className="w-4 h-4" /></button>}
        </div>
      </div>
    )
  }
  return (
    <div ref={box} className="relative" onBlur={e => { if (!box.current?.contains(e.relatedTarget as Node)) setFocused(false) }}>
      <span className="block text-xs font-medium text-gray-600 mb-1">Client</span>
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input value={q} disabled={disabled} onFocus={() => setFocused(true)} onChange={e => setQ(e.target.value)} placeholder="Search a client" className={`${input} pl-8`} />
      </div>
      {focused && hits.length > 0 && (
        <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg py-1">
          {hits.map(h => (
            <button key={h.id} onClick={() => { onChange({ id: h.id, name: h.full_name }); setQ(''); setFocused(false) }}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-50">
              {h.full_name || h.email || 'Client'}{h.email && h.full_name ? <span className="text-xs text-gray-400"> · {h.email}</span> : null}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
