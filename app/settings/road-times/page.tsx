'use client'

// ============================================
// Settings → Road times
// ============================================
// How far and how long by road from one city to every other
// (docs/integrations/LOCATIONS.md, stage D; migration 497). Figures come from
// OpenStreetMap road data unless the company keeps its own, which wins.

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Pencil, RotateCcw, Check, X } from 'lucide-react'
import { formatDriveTime, type RoadTimeSource } from '@/lib/maps/road-times'

interface Pair { from: string; to: string; km: number; minutes: number; source: RoadTimeSource }
interface Data { cities: string[]; pairs: Pair[]; yours: number; canWrite: boolean; credit: string }

const SOURCE: Record<RoadTimeSource, { label: string; cls: string }> = {
  yours: { label: 'Yours', cls: 'bg-primary-50 text-primary-700' },
  osm: { label: 'Map data', cls: 'bg-gray-100 text-gray-600' },
  estimate: { label: 'Rough estimate', cls: 'bg-amber-50 text-amber-700' },
}

export default function RoadTimesPage() {
  const [city, setCity] = useState('Luxor')
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ to: string; km: string; time: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async (c: string) => {
    setError(null)
    const res = await fetch(`/api/settings/road-times?city=${encodeURIComponent(c)}`, { cache: 'no-store' })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json.success) { setError(json.error || 'Could not load road times.'); return }
    setData(json.data)
  }, [])
  useEffect(() => { void load(city) }, [city, load])

  const save = async () => {
    if (!editing) return
    setBusy(true); setError(null)
    try {
      const res = await fetch('/api/settings/road-times', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: city, to: editing.to, km: editing.km, time: editing.time }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) { setError(json.error || 'Could not save.'); return }
      setEditing(null)
      await load(city)
    } finally { setBusy(false) }
  }

  const reset = async (to: string) => {
    setBusy(true); setError(null)
    try {
      const res = await fetch(`/api/settings/road-times?from=${encodeURIComponent(city)}&to=${encodeURIComponent(to)}`, { method: 'DELETE' })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) { setError(json.error || 'Could not reset.'); return }
      await load(city)
    } finally { setBusy(false) }
  }

  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-semibold text-gray-900">Road times</h1>
      <p className="mt-1 text-sm text-gray-600">
        How far and how long by road between cities. The figures come from map data and assume clear roads, so real drives are often longer.
        Put in your own drivers&apos; times where you know them: yours are always used.
      </p>

      <div className="mt-4 flex items-center gap-3">
        <label className="text-sm text-gray-700">From</label>
        <select value={city} onChange={e => { setEditing(null); setCity(e.target.value) }} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm">
          {(data?.cities ?? [city]).map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        {data && data.yours > 0 && <span className="text-xs text-gray-500">{data.yours} of your own figures kept</span>}
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <div className="mt-4 overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs text-gray-600">
            <tr><th className="px-4 py-2">To</th><th className="px-4 py-2 text-right">Distance</th><th className="px-4 py-2 text-right">Driving time</th><th className="px-4 py-2">From</th><th className="px-4 py-2" /></tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {!data && <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500"><Loader2 className="inline h-4 w-4 animate-spin" /></td></tr>}
            {data?.pairs.map(p => editing?.to === p.to ? (
              <tr key={p.to} className="bg-primary-50/40">
                <td className="px-4 py-2 font-medium text-gray-900">{p.to}</td>
                <td className="px-4 py-2 text-right"><input value={editing.km} onChange={e => setEditing({ ...editing, km: e.target.value })} className="w-20 rounded border border-gray-300 px-2 py-1 text-right" aria-label="Distance in km" /> km</td>
                <td className="px-4 py-2 text-right"><input value={editing.time} onChange={e => setEditing({ ...editing, time: e.target.value })} placeholder="3:25" className="w-20 rounded border border-gray-300 px-2 py-1 text-right" aria-label="Driving time" /></td>
                <td className="px-4 py-2 text-xs text-gray-500">h:mm or minutes</td>
                <td className="px-4 py-2 text-right whitespace-nowrap">
                  <button type="button" onClick={() => void save()} disabled={busy} className="p-1 text-green-700 hover:bg-green-50 rounded" aria-label="Save"><Check className="h-4 w-4" /></button>
                  <button type="button" onClick={() => setEditing(null)} className="p-1 text-gray-500 hover:bg-gray-100 rounded" aria-label="Cancel"><X className="h-4 w-4" /></button>
                </td>
              </tr>
            ) : (
              <tr key={p.to}>
                <td className="px-4 py-2 text-gray-900">{p.to}</td>
                <td className="px-4 py-2 text-right tabular-nums">{Math.round(p.km)} km</td>
                <td className="px-4 py-2 text-right tabular-nums">{formatDriveTime(p.minutes)}</td>
                <td className="px-4 py-2"><span className={`rounded px-1.5 py-0.5 text-xs ${SOURCE[p.source].cls}`}>{SOURCE[p.source].label}</span></td>
                <td className="px-4 py-2 text-right whitespace-nowrap">
                  {data.canWrite && (
                    <>
                      <button type="button" onClick={() => setEditing({ to: p.to, km: String(Math.round(p.km)), time: formatDriveTime(p.minutes).replace(/^(\d+)h(\d*)$/, (_, h, m) => `${h}:${m || '00'}`).replace(/ min$/, '') })}
                        className="p-1 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded" aria-label={`Edit ${p.to}`}><Pencil className="h-4 w-4" /></button>
                      {p.source === 'yours' && (
                        <button type="button" onClick={() => void reset(p.to)} disabled={busy} title="Use the map figure again"
                          className="p-1 text-gray-500 hover:text-amber-700 hover:bg-amber-50 rounded" aria-label={`Reset ${p.to}`}><RotateCcw className="h-4 w-4" /></button>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && <p className="mt-2 text-[11px] text-gray-400">{data.credit}</p>}
    </div>
  )
}
