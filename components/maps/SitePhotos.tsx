'use client'

// A photo of each site, per company (migration 503), on Rates → Attractions.
// The client's quote page shows it on each day that visits the site.

import { useCallback, useEffect, useRef, useState } from 'react'
import { ImagePlus, Loader2, X } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'

export interface SitePhoto { key: string; name: string; city: string; url: string }

/** This company's site photos, by siteKey. */
export function useSitePhotos() {
  const [photos, setPhotos] = useState<SitePhoto[]>([])
  const reload = useCallback(async () => {
    const res = await fetch('/api/maps/site-photos', { cache: 'no-store' }).catch(() => null)
    const json = await res?.json().catch(() => ({}))
    if (res?.ok && json?.success) setPhotos(json.data)
  }, [])
  useEffect(() => { void reload() }, [reload])
  return { byKey: new Map(photos.map(p => [p.key, p])), reload }
}

/** The table cell: the photo (click to replace, × to remove), or "Add photo". */
export function SitePhotoCell({ name, city, photo, canEdit, onChanged }: {
  name: string
  city: string
  photo: SitePhoto | undefined
  canEdit: boolean
  onChanged: () => void
}) {
  const { t } = useI18n()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const upload = async (file: File) => {
    setBusy(true); setError(null)
    try {
      const form = new FormData()
      form.set('name', name); form.set('city', city); form.set('file', file)
      const res = await fetch('/api/maps/site-photos', { method: 'POST', body: form })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) setError(t(json.error || 'The photo could not be saved.'))
      else onChanged()
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const remove = async () => {
    if (!confirm(t('Remove the photo of {name}?', { name }))) return
    setBusy(true); setError(null)
    try {
      const res = await fetch(`/api/maps/site-photos?name=${encodeURIComponent(name)}&city=${encodeURIComponent(city)}`, { method: 'DELETE' })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) setError(t(json.error || 'The photo could not be removed.'))
      else onChanged()
    } finally {
      setBusy(false)
    }
  }

  const picker = (
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden"
      onChange={e => { const f = e.target.files?.[0]; if (f) void upload(f) }} />
  )

  if (busy) return <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
  return (
    <div className="flex flex-col gap-1">
      {photo ? (
        <div className="relative inline-block w-14">
          <button type="button" disabled={!canEdit} onClick={() => input.current?.click()} title={canEdit ? t('Replace the photo') : photo.name}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the company's own upload */}
            <img src={photo.url} alt={photo.name} className="h-10 w-14 rounded object-cover border border-gray-200" />
          </button>
          {canEdit && (
            <button type="button" onClick={() => void remove()} title={t('Remove the photo')}
              className="absolute -right-1.5 -top-1.5 rounded-full bg-white border border-gray-300 p-0.5 text-gray-500 hover:text-red-600">
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      ) : canEdit ? (
        <button type="button" onClick={() => input.current?.click()}
          className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-primary-700 hover:underline">
          <ImagePlus className="h-3.5 w-3.5" /> {t('Add photo')}
        </button>
      ) : (
        <span className="text-xs text-gray-300">—</span>
      )}
      {canEdit && picker}
      {error && <span className="text-[11px] text-red-600 max-w-[10rem]">{error}</span>}
    </div>
  )
}
