'use client'

// "New request": a returning customer asks for another trip by phone or in
// person. Someone new is added under Clients, which opens their request.

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { showToast } from '@/app/contexts/ToastContext'

interface Hit { id: string; name: string | null; email: string | null; phone: string | null }

export default function NewRequestDialog({ onClose, onAdded }: { onClose: () => void; onAdded: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<Hit[] | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) { setHits(null); return }
    const ctrl = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const json = await (await fetch(`/api/clients?limit=8&search=${encodeURIComponent(q)}`, { signal: ctrl.signal })).json()
        setHits(json.success ? json.data : [])
      } catch { /* a newer search took its place */ }
    }, 250)
    return () => { clearTimeout(timer); ctrl.abort() }
  }, [query])

  const add = async (clientId: string) => {
    setSaving(true)
    try {
      const res = await fetch('/api/sales-board', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: clientId }) })
      const json = await res.json().catch(() => ({}))
      if (json.success) onAdded(json.data.id)
      else showToast('error', json.error || 'Could not add the request')
    } catch {
      showToast('error', 'Could not add the request')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center pt-24 px-4 bg-black/40" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="new-request" className="bg-white rounded-lg shadow-2xl w-full max-w-md p-5 space-y-3">
        <h2 id="new-request" className="text-base font-semibold text-gray-900">New request</h2>
        <p className="text-sm text-gray-600">Who is asking? If they already have a request without a booking, that one opens.</p>
        <input autoFocus aria-label="Find a client" placeholder="Name, email or phone" value={query} onChange={e => setQuery(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
        {hits && (hits.length === 0 ? <p className="text-sm text-gray-500">No client found.</p> : (
          <ul className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-64 overflow-y-auto">
            {hits.map(h => (
              <li key={h.id}>
                <button type="button" disabled={saving} onClick={() => add(h.id)} className="w-full text-left px-3 py-2 hover:bg-gray-50 disabled:opacity-50">
                  <span className="block text-sm text-gray-900">{h.name || h.email || h.phone}</span>
                  <span className="block text-xs text-gray-500">{[h.email, h.phone].filter(Boolean).join(' · ')}</span>
                </button>
              </li>
            ))}
          </ul>
        ))}
        <div className="flex items-center justify-between pt-1">
          <Link href="/clients/new" className="text-sm text-primary-700 hover:underline">Add a new client</Link>
          <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-lg">Cancel</button>
        </div>
      </div>
    </div>
  )
}
