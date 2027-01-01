'use client'

// Where sites are, on the entrance-fee page and Autoura's own list
// (docs/integrations/LOCATIONS.md, stage B; migration 496). The positions are
// one shared list (/api/maps/sites); this file reads it and edits one site.

import { useCallback, useEffect, useState } from 'react'
import { MapPin, X, ExternalLink, Loader2 } from 'lucide-react'
import PositionPicker, { type PickedPosition } from '@/components/maps/PositionPicker'
import { googleMapsLink } from '@/lib/maps/position'
import type { MapSite } from '@/lib/maps/sites'
import { useI18n } from '@/components/i18n/LanguageProvider'

/** The sites this company sells (or every company's, for Autoura), by siteKey. */
export function useMapSites(scope?: 'all') {
  const [sites, setSites] = useState<MapSite[]>([])
  const [loaded, setLoaded] = useState(false)
  const reload = useCallback(async () => {
    try {
      const res = await fetch(`/api/maps/sites${scope ? `?scope=${scope}` : ''}`, { cache: 'no-store' })
      const json = await res.json().catch(() => ({}))
      if (res.ok && json.success) setSites(json.data)
    } finally {
      setLoaded(true)
    }
  }, [scope])
  useEffect(() => { void reload() }, [reload])
  return { sites, byKey: new Map(sites.map(s => [s.key, s])), loaded, reload }
}

const placed = (s: MapSite | undefined) => !!s && s.lat !== null && s.lng !== null

/** The table cell: "On the map" or "Missing"; a click opens the editor. */
export function SiteMapCell({ site, onOpen }: { site: MapSite | undefined; onOpen: (s: MapSite) => void }) {
  const { t } = useI18n()
  if (!site) return <span className="text-xs text-gray-300">—</span>
  return placed(site) ? (
    <button type="button" onClick={() => onOpen(site)} title={site.placed_by === 'shared' ? t('Placed in the shared list') : t('Placed by your company')}
      className="inline-flex items-center gap-1 text-xs font-medium text-green-700 hover:underline">
      <MapPin className="h-3.5 w-3.5" /> {t('On map')}
    </button>
  ) : (
    <button type="button" onClick={() => onOpen(site)} className="text-xs font-medium text-amber-700 hover:underline">{t('Missing')}</button>
  )
}

/** Place, move or clear one site. Someone else's pin is shown, not editable. */
export function SitePinDialog({ site, onClose, onSaved }: { site: MapSite; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n()
  const [value, setValue] = useState<PickedPosition | null>(
    placed(site) ? { lat: site.lat!, lng: site.lng!, position_source: site.position_source ?? 'pin' } : null,
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    setSaving(true); setError(null)
    try {
      const res = await fetch('/api/maps/sites', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: site.name, city: site.city, lat: value?.lat ?? null, lng: value?.lng ?? null, position_source: value?.position_source ?? null }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) { setError(t(json.error || 'Could not save.')); return }
      onSaved()
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl" onClick={e => e.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-gray-900">{site.name}</h3>
            <p className="text-xs text-gray-500">{t('{city} · one position shared by every company that sells this site', { city: site.city })}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600" aria-label={t('Close')}><X className="h-4 w-4" /></button>
        </div>

        {site.can_edit ? (
          <PositionPicker value={value} onChange={setValue} name={site.name} city={site.city} />
        ) : (
          <div className="space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">
            <p className="flex items-center gap-1.5"><MapPin className="h-4 w-4" /> {t('On the map: {position}', { position: `${site.lat}, ${site.lng}` })}
              <a href={googleMapsLink({ lat: site.lat!, lng: site.lng! })} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-1 text-xs text-primary-600 hover:underline">{t('Check')} <ExternalLink className="h-3 w-3" /></a>
            </p>
            <p className="text-xs text-gray-500">{t("This pin is in the shared list. If it's wrong, tell Autoura through Support and we'll move it.")}</p>
          </div>
        )}

        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50">{site.can_edit ? t('Cancel') : t('Close')}</button>
          {site.can_edit && (
            <button type="button" onClick={() => void save()} disabled={saving}
              className="inline-flex items-center gap-1 rounded-lg bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-60">
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {t('Save')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
