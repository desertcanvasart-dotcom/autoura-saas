'use client'

// Under the hotel form's Area field: the zone the nearest zoned hotels suggest
// (docs/integrations/LOCATIONS.md, stage C). "Use" fills the field; the person
// still saves. A zone sets a transfer's price, so it is never changed silently.

import { useEffect, useState } from 'react'
import { MapPin } from 'lucide-react'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { zoneLabel, type CityZone } from '@/lib/rates/city-zones'
import type { ZoneSuggestion } from '@/lib/maps/zone-suggest'
import { useI18n } from '@/components/i18n/LanguageProvider'

type Result = { data: ZoneSuggestion | null; reason?: 'no_position' | 'no_neighbours' }

export default function ZoneSuggestionHint({ propertyId, city, excludeRateId, current, zones, onUse }: {
  propertyId: string
  city: string
  excludeRateId?: string
  current: string
  zones: CityZone[]
  onUse: (zoneKey: string) => void
}) {
  const { t } = useI18n()
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    if (!propertyId || !city) { setResult(null); return }
    let alive = true
    const params = new URLSearchParams({ property_id: propertyId, city })
    if (excludeRateId) params.set('exclude', excludeRateId)
    fetch(`/api/rates/hotels/zone-suggestion?${params}`, { cache: 'no-store' })
      .then(r => r.json())
      .then(j => { if (alive && j?.success) setResult({ data: j.data, reason: j.reason }) })
      .catch(() => {})
    return () => { alive = false }
  }, [propertyId, city, excludeRateId])

  if (!result) return null
  if (result.reason === 'no_position') {
    return <p className="mt-1 text-xs text-gray-400">{t("Pin this hotel on the map (its supplier's Properties) to get an area suggestion from nearby hotels.")}</p>
  }
  const s = result.data
  if (!s || s.zone === current) return null
  // A suggestion for a zone the city no longer has is no help.
  const known = zones.some(z => z.key === s.zone && z.city.trim().toLowerCase() === city.trim().toLowerCase())
  if (!known) return null

  const label = zoneLabel(zones, city, s.zone)
  const basis = s.basis.map(b => `${b.name} ${b.km} km${b.zone !== s.zone ? ` (${zoneLabel(zones, city, b.zone)})` : ''}`).join(' · ')
  return (
    <div className={`mt-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${current ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-blue-200 bg-blue-50 text-blue-800'}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1">
          <MapPin className="h-3 w-3 shrink-0" />
          <span>{current
            ? <SentenceWith text={s.agreement === 'mixed' ? t("Nearby hotels are mostly in {area}. Check this hotel's area.") : t("Nearby hotels are in {area}. Check this hotel's area.")} parts={{ area: <strong>{label}</strong> }} />
            : <SentenceWith text={s.agreement === 'mixed' ? t('Nearby hotels suggest {area} (not all agree).') : t('Nearby hotels suggest {area}.')} parts={{ area: <strong>{label}</strong> }} />}</span>
        </span>
        <button type="button" onClick={() => onUse(s.zone)} className="shrink-0 rounded border border-current px-1.5 py-0.5 font-medium hover:bg-white">{t('Use')}</button>
      </div>
      <p className="mt-0.5 opacity-75">{basis}</p>
    </div>
  )
}
