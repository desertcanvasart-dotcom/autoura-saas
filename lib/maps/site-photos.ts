// ============================================
// A photo of each site, per company (migration 503)
// ============================================
// Each company adds its own photo per site on Rates → Attractions. The
// client's quote page shows, on each day, the photos of the sites that day
// visits: the day's entrance-fee lines name them ("Philae Temple").
//
// A line is matched by the site's name: a grid line carries the fee's own
// name, but the day's city is not always the fee's ("Giza Plateau" on a
// Cairo day). When two sites share a name, the one in the day's city wins.
//
// Pure: the routes, the page and the tests share it.

import { siteKey } from './sites'

export const SITE_PHOTOS_BUCKET = 'site-photos'
/** The bucket's own limits (migration 503). */
export const SITE_PHOTO_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/avif': 'avif' }
export const SITE_PHOTO_MAX_BYTES = 10 * 1024 * 1024
/** At most this many photos on one day, in the day's order. */
export const MAX_DAY_PHOTOS = 4

export interface SitePhotoRow {
  match_key: string
  name: string
  city: string
  image_url: string
}

export interface DaySitePhoto {
  name: string
  url: string
}

/** A service line, as the trip page reads it. */
export interface PhotoLine {
  dayNumber: number
  /** Its type and the grid's tag, to know it is a site's ticket. */
  type: string
  kind: string | null
  name: string
}

const nameKey = (name: string) => siteKey(name, '').replace(/\|$/, '')
/** "Karnak Temple (EUR)" → "Karnak Temple": the name without a trailing detail. */
const bare = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, '').trim()

/** Is this line a site's entrance ticket? */
export function isSiteLine(line: Pick<PhotoLine, 'type' | 'kind'>): boolean {
  const t = line.type.toLowerCase()
  return line.kind === 'entrance_fees' || t === 'entrance_fee' || t === 'entrance' || t === 'entrance_fees' || t === 'attraction'
}

/**
 * The photos for each day, by day number: the sites its ticket lines name
 * that this company has a photo of, once each, in the order of the lines.
 */
export function daySitePhotos(
  lines: readonly PhotoLine[],
  dayCity: (dayNumber: number) => string | null,
  photos: readonly SitePhotoRow[],
): Map<number, DaySitePhoto[]> {
  const byName = new Map<string, SitePhotoRow[]>()
  for (const p of photos) {
    if (!p.image_url?.startsWith('https://')) continue
    const k = nameKey(p.name)
    byName.set(k, [...(byName.get(k) ?? []), p])
  }
  const out = new Map<number, DaySitePhoto[]>()
  if (byName.size === 0) return out
  for (const line of lines) {
    if (!isSiteLine(line) || !line.name) continue
    const name = bare(line.name)
    const found = byName.get(nameKey(name))
    if (!found?.length) continue
    const city = dayCity(line.dayNumber)
    const pick = (city && found.find(p => p.match_key === siteKey(p.name, city))) || found[0]
    const list = out.get(line.dayNumber) ?? []
    if (list.length >= MAX_DAY_PHOTOS || list.some(x => x.url === pick.image_url)) continue
    out.set(line.dayNumber, [...list, { name: pick.name, url: pick.image_url }])
  }
  return out
}
