// Suggest a hotel's zone from where it is (docs/integrations/LOCATIONS.md,
// stage C, decision 3a): the nearest hotels in the same city that already have
// a zone vote, the closer the louder. It is only a suggestion: a zone sets a
// transfer's price, so a person picks it and saves; nothing is changed here.
//
// Pure: the suggestion API and the tests share it.

import type { Position } from '@/lib/maps/position'

/** Straight-line distance in km (haversine). */
export function distanceKm(a: Position, b: Position): number {
  const R = 6371
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

export interface ZonedHotel { name: string; lat: number; lng: number; zone: string }

export interface ZoneSuggestion {
  zone: string
  /** 'clear' when the nearest hotels agree; 'mixed' when some nearby hotels are in another zone. */
  agreement: 'clear' | 'mixed'
  /** The hotels it was based on, nearest first. */
  basis: { name: string; km: number; zone: string }[]
}

/** How many neighbours vote, and how far away one may be and still count. */
export const NEIGHBOURS = 3
export const MAX_KM = 15

/**
 * The zone most of the nearest zoned hotels share (each weighted by 1/distance),
 * or null when no zoned hotel in the city is within MAX_KM. The caller passes
 * only hotels in the same city, with a position and a zone, never the hotel
 * itself.
 */
export function suggestZone(at: Position, neighbours: ZonedHotel[]): ZoneSuggestion | null {
  const near = neighbours
    .map(h => ({ ...h, km: distanceKm(at, h) }))
    .filter(h => h.km <= MAX_KM)
    .sort((a, b) => a.km - b.km)
    .slice(0, NEIGHBOURS)
  if (near.length === 0) return null

  const weight = new Map<string, number>()
  // 50 m floor: two hotels at one address shouldn't swamp the vote.
  for (const h of near) weight.set(h.zone, (weight.get(h.zone) ?? 0) + 1 / Math.max(h.km, 0.05))
  const [zone] = [...weight.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]

  return {
    zone,
    agreement: near.every(h => h.zone === zone) ? 'clear' : 'mixed',
    basis: near.map(h => ({ name: h.name, km: Math.round(h.km * 10) / 10, zone: h.zone })),
  }
}
