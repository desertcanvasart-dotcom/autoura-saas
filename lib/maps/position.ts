// A place's map position (docs/integrations/LOCATIONS.md, stage B).
// Pure: the property form, the property API, the CSV import and the tests
// share it.

import { msg } from '@/lib/i18n/core'

export const POSITION_SOURCES = ['pin', 'search', 'link', 'typed', 'import'] as const
export type PositionSource = (typeof POSITION_SOURCES)[number]

export interface Position { lat: number; lng: number }

const inRange = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180

/** Six decimals is about 10 cm: plenty, and stable when round-tripped through a CSV. */
export const round6 = (n: number) => Math.round(n * 1e6) / 1e6

const pair = (a: string, b: string): Position | null => {
  const lat = Number(a), lng = Number(b)
  return inRange(lat, lng) ? { lat: round6(lat), lng: round6(lng) } : null
}

/**
 * Reads a position from what a person pastes:
 *  - typed coordinates: "25.6872, 32.6396" or "25.6872 32.6396";
 *  - a Google Maps link: the place's own point (!3d…!4d…) wins over the
 *    view's centre (@lat,lng), then ?q= / ?query= / ?ll= coordinates;
 *  - an OpenStreetMap link: ?mlat=…&mlon=… or #map=zoom/lat/lng.
 * Returns what kind of input it was, or null when it holds no position.
 * A short link (maps.app.goo.gl) holds none until opened: the caller says so.
 */
export function parsePositionText(input: string): { position: Position; source: 'link' | 'typed' } | null {
  const text = String(input ?? '').trim()
  if (!text) return null
  const num = '(-?\\d{1,3}(?:\\.\\d+)?)'

  const typed = text.match(new RegExp(`^${num}\\s*[,;\\s]\\s*${num}$`))
  if (typed) {
    const p = pair(typed[1], typed[2])
    return p ? { position: p, source: 'typed' } : null
  }

  if (!/^https?:\/\//i.test(text)) return null
  let decoded = text
  try { decoded = decodeURIComponent(text) } catch { /* keep as is */ }
  const tries: RegExp[] = [
    new RegExp(`!3d${num}!4d${num}`),
    new RegExp(`@${num},${num}`),
    new RegExp(`[?&](?:q|query|ll|destination|center)=${num},\\s*${num}`),
    new RegExp(`[?&]mlat=${num}&mlon=${num}`),
    new RegExp(`#map=\\d+(?:\\.\\d+)?/${num}/${num}`),
  ]
  for (const re of tries) {
    const m = decoded.match(re)
    if (m) {
      const p = pair(m[1], m[2])
      if (p) return { position: p, source: 'link' }
    }
  }
  return null
}

/** A short map link that must be opened first to show its coordinates. */
export const isShortMapLink = (input: string) => /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(String(input ?? '').trim())

/**
 * The position fields of a write, checked. `undefined` = the body doesn't
 * touch the position; a cleared position is all three null.
 */
export function positionFields(body: Record<string, unknown>):
  | { ok: true; value?: { lat: number | null; lng: number | null; position_source: PositionSource | null; position_set_at: string | null } }
  | { ok: false; error: string } {
  if (!('lat' in body) && !('lng' in body)) return { ok: true }
  const blank = (v: unknown) => v === null || v === undefined || v === ''
  if (blank(body.lat) && blank(body.lng)) {
    return { ok: true, value: { lat: null, lng: null, position_source: null, position_set_at: null } }
  }
  if (blank(body.lat) || blank(body.lng)) return { ok: false, error: msg('A position needs both latitude and longitude.') }
  const lat = Number(body.lat), lng = Number(body.lng)
  if (!inRange(lat, lng)) return { ok: false, error: msg('Latitude must be between -90 and 90, and longitude between -180 and 180.') }
  const source = String(body.position_source ?? 'pin') as PositionSource
  if (!POSITION_SOURCES.includes(source)) return { ok: false, error: `position_source must be one of: ${POSITION_SOURCES.join(', ')}` }
  return { ok: true, value: { lat: round6(lat), lng: round6(lng), position_source: source, position_set_at: new Date().toISOString() } }
}

/** A Google Maps link to check a position by eye (opening a link stores nothing). */
export const googleMapsLink = (p: Position) => `https://www.google.com/maps?q=${p.lat},${p.lng}`
