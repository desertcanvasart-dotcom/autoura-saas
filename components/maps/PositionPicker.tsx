'use client'

// Set where a place is (docs/integrations/LOCATIONS.md, stage B): search a
// name, paste a map link or coordinates, or click the map. Nothing is kept
// until the form it sits in is saved; the person checks the pin first.

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { MapPin, Search, X, ExternalLink, Loader2 } from 'lucide-react'
import { parsePositionText, isShortMapLink, googleMapsLink, round6, type Position, type PositionSource } from '@/lib/maps/position'
import { cityLocator } from '@/lib/maps/route'
import { mapTiles } from '@/lib/maps/tiles'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { supplierRefusal } from '@/components/suppliers/supplier-words'
import type { PlaceResult } from '@/lib/maps/search'

const PinMap = dynamic(() => import('@/components/maps/PinMapCanvas'), {
  ssr: false,
  loading: () => <div className="h-[260px] animate-pulse rounded-lg bg-gray-100" />,
})

export interface PickedPosition { lat: number; lng: number; position_source: PositionSource }

export default function PositionPicker({ value, onChange, name, city }: {
  value: PickedPosition | null
  onChange: (v: PickedPosition | null) => void
  /** The place's name and city: the starting search, and where the map opens. */
  name?: string
  city?: string
}) {
  const i18n = useI18n()
  const { t } = i18n
  const tiles = useMemo(() => mapTiles(), [])
  const cityAt = useMemo(() => (city ? cityLocator()(city) : null), [city])
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlaceResult[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [paste, setPaste] = useState('')

  const set = (p: Position, source: PositionSource) => {
    onChange({ lat: round6(p.lat), lng: round6(p.lng), position_source: source })
    setNote(null)
  }

  const search = async () => {
    const q = (query || name || '').trim()
    if (q.length < 3) { setNote(t('Type at least 3 letters to search.')); return }
    setBusy(true); setNote(null)
    try {
      const params = new URLSearchParams({ q })
      if (city) params.set('city', city)
      const res = await fetch(`/api/maps/search?${params}`, { cache: 'no-store' })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) { setResults(null); setNote(json.error ? supplierRefusal(i18n, json.error) : t('The search did not work. Paste a map link instead.')); return }
      setResults(json.data)
      if (!json.data.length) setNote(t('Nothing found. Try another spelling, or paste a map link.'))
    } finally {
      setBusy(false)
    }
  }

  const applyPaste = () => {
    if (isShortMapLink(paste)) { setNote(t('That short link hides its position. Open it, then copy the long address from the browser bar, or copy the coordinates.')); return }
    const got = parsePositionText(paste)
    if (!got) { setNote(t('No position found in that. Paste a Google Maps or OpenStreetMap link, or coordinates like 25.6872, 32.6396.')); return }
    set(got.position, got.source)
    setPaste('')
  }

  return (
    <div className="space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-gray-700">
          <MapPin className="h-3.5 w-3.5" />
          {value ? t('On the map: {position}', { position: `${value.lat}, ${value.lng}` }) : t('Not on the map yet')}
        </span>
        {value && (
          <span className="flex items-center gap-3 text-xs">
            <a href={googleMapsLink(value)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary-600 hover:underline">
              {t('Check')} <ExternalLink className="h-3 w-3" />
            </a>
            <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-1 text-gray-500 hover:text-red-600">
              <X className="h-3 w-3" /> {t('Clear', undefined, 'pin')}
            </button>
          </span>
        )}
      </div>

      <div className="flex gap-2">
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder={name ? t('Search: {name}', { name }) : t('Search a name or address')}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void search() } }}
          className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
        <button type="button" onClick={() => void search()} disabled={busy}
          className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-60">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />} {t('Search')}
        </button>
      </div>
      {results && results.length > 0 && (
        <ul className="max-h-40 divide-y divide-gray-100 overflow-auto rounded-lg border border-gray-200 bg-white text-sm">
          {results.map((r, i) => (
            <li key={i}>
              <button type="button" onClick={() => { set(r, 'search'); setResults(null) }} className="w-full px-3 py-1.5 text-left hover:bg-gray-50">
                <span className="font-medium text-gray-900">{r.name}</span>
                <span className="block truncate text-xs text-gray-500">{r.address}</span>
              </button>
            </li>
          ))}
          <li className="px-3 py-1 text-[11px] text-gray-400">{t('Search results © OpenStreetMap contributors')}</li>
        </ul>
      )}

      <div className="flex gap-2">
        <input value={paste} onChange={e => setPaste(e.target.value)} placeholder={t('Or paste a map link, or coordinates (25.6872, 32.6396)')}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); applyPaste() } }}
          className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
        <button type="button" onClick={applyPaste} disabled={!paste.trim()}
          className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-60">{t('Use')}</button>
      </div>

      {tiles && (
        <>
          <PinMap at={value} fallback={cityAt} tiles={tiles} onPick={p => set(p, 'pin')} />
          <p className="text-[11px] text-gray-500">{t('Click the map to place or move the pin.')}</p>
        </>
      )}
      {note && <p className="text-xs text-amber-700">{note}</p>}
    </div>
  )
}
