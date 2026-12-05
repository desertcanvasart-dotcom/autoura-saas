// The shared list of where sites are (docs/integrations/LOCATIONS.md, stage B,
// migration 496). Pure: the sites API, the entrance-fee page and the tests
// share it.

import type { PositionSource } from '@/lib/maps/position'

/**
 * How a company's entrance-fee line finds its site: the name and the city,
 * lower-cased, dashes made plain and spaces collapsed. "Tombs Of The Nobles –
 * El Khokha" and "tombs of the nobles - el khokha" are the same site.
 */
export function siteKey(name: string, city: string): string {
  const norm = (s: string) => String(s ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‐-―−]/g, '-')
    .replace(/\s*-\s*/g, ' - ')
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
  return `${norm(name)}|${norm(city)}`
}

/** One site as a company's screens see it. */
export interface MapSite {
  key: string
  name: string
  city: string
  lat: number | null
  lng: number | null
  position_source: PositionSource | null
  /** Who placed it: 'you' (this company), 'shared' (Autoura or another company), or null when it isn't placed. */
  placed_by: 'you' | 'shared' | null
  /** Whether the person asking may move or clear it. */
  can_edit: boolean
}

export interface MapSiteRow {
  name: string
  city: string
  match_key: string
  lat: number | null
  lng: number | null
  position_source: string | null
  set_by_tenant: string | null
}

/**
 * A company may place a site nobody has placed, and move or clear one it
 * placed itself. Autoura's super admin may change any. A position someone
 * else set is kept: the company tells Autoura (Support) if it's wrong.
 */
export function canEditSite(row: Pick<MapSiteRow, 'lat' | 'set_by_tenant'> | null, tenantId: string, superAdmin: boolean): boolean {
  if (superAdmin) return true
  if (!row || row.lat === null) return true
  return row.set_by_tenant === tenantId
}

/**
 * The company's sites (distinct name + city from its entrance fees), each with
 * the shared position if there is one. Names come from the company's own
 * lines; the shared row adds only the position.
 */
export function companySites(
  lines: { attraction_name: string; city: string }[],
  rows: MapSiteRow[],
  tenantId: string,
  superAdmin: boolean,
): MapSite[] {
  const byKey = new Map(rows.map(r => [r.match_key, r]))
  const seen = new Map<string, MapSite>()
  for (const l of lines) {
    if (!l.attraction_name?.trim() || !l.city?.trim()) continue
    const key = siteKey(l.attraction_name, l.city)
    if (seen.has(key)) continue
    const row = byKey.get(key) ?? null
    const placed = row && row.lat !== null && row.lng !== null
    seen.set(key, {
      key,
      name: l.attraction_name.trim(),
      city: l.city.trim(),
      lat: placed ? row.lat : null,
      lng: placed ? row.lng : null,
      position_source: placed ? (row.position_source as PositionSource) : null,
      placed_by: placed ? (row.set_by_tenant === tenantId ? 'you' : 'shared') : null,
      can_edit: canEditSite(row, tenantId, superAdmin),
    })
  }
  return [...seen.values()].sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name))
}
