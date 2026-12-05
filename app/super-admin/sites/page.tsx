'use client'

// The shared list of where sites are (docs/integrations/LOCATIONS.md, stage B,
// migration 496): every company's sites, so Autoura can place them once for
// everyone and move a pin a company says is wrong.

import { useMemo, useState } from 'react'
import { useMapSites, SiteMapCell, SitePinDialog } from '@/components/maps/SitePins'
import type { MapSite } from '@/lib/maps/sites'

export default function SharedSitesPage() {
  const { sites, loaded, reload } = useMapSites('all')
  const [missingOnly, setMissingOnly] = useState(true)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<MapSite | null>(null)

  const missing = sites.filter(s => s.lat === null).length
  const shown = useMemo(() => sites.filter(s =>
    (!missingOnly || s.lat === null)
    && (!q || `${s.name} ${s.city}`.toLowerCase().includes(q.toLowerCase()))), [sites, missingOnly, q])

  return (
    <div className="p-6 max-w-5xl">
      <h1 className="text-2xl font-bold text-white">Sites on the map</h1>
      <p className="text-sm text-gray-400 mt-1">One position per site, shared by every company that sells it. Companies can place a site no one has placed; only you can move a pin someone else set.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search a site or city" className="rounded-lg bg-gray-800 px-3 py-1.5 text-sm text-white placeholder-gray-500" />
        <label className="flex items-center gap-2 text-sm text-gray-300">
          <input type="checkbox" checked={missingOnly} onChange={e => setMissingOnly(e.target.checked)} /> Not on the map only
        </label>
        {loaded && <span className="text-sm text-gray-400">{missing} of {sites.length} sites not on the map</span>}
      </div>
      <div className="mt-4 overflow-hidden rounded-lg bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs text-gray-600">
            <tr><th className="px-4 py-2">Site</th><th className="px-4 py-2">City</th><th className="px-4 py-2">Map</th></tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {!loaded && <tr><td colSpan={3} className="px-4 py-6 text-center text-gray-500">Loading…</td></tr>}
            {loaded && shown.length === 0 && <tr><td colSpan={3} className="px-4 py-6 text-center text-gray-500">Nothing to show.</td></tr>}
            {shown.map(s => (
              <tr key={s.key}>
                <td className="px-4 py-2 text-gray-900">{s.name}</td>
                <td className="px-4 py-2 text-gray-600">{s.city}</td>
                <td className="px-4 py-2"><SiteMapCell site={s} onOpen={setOpen} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && <SitePinDialog site={open} onClose={() => setOpen(null)} onSaved={() => void reload()} />}
    </div>
  )
}
