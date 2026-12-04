// Map search results, shaped for the pin picker (app/api/maps/search).

import { round6 } from '@/lib/maps/position'

export interface PlaceResult { name: string; address: string; lat: number; lng: number; kind: string }

export function shapeResults(raw: unknown): PlaceResult[] {
  if (!Array.isArray(raw)) return []
  const out: PlaceResult[] = []
  for (const r of raw as Array<Record<string, unknown>>) {
    const lat = Number(r.lat), lng = Number(r.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    const display = String(r.display_name ?? '')
    out.push({
      name: String(r.name || display.split(',')[0] || '').slice(0, 200),
      address: display.slice(0, 300),
      lat: round6(lat), lng: round6(lng),
      kind: [r.category, r.type].filter(Boolean).join(' · ').slice(0, 60),
    })
  }
  return out
}
