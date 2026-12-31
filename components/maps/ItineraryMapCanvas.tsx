'use client'

// The Leaflet part of the trip map. Loaded only in the browser (Leaflet needs
// `window`), through next/dynamic in ItineraryMap.tsx.
//
// Circle markers, not Leaflet's default pin: the default pin is an image the
// app's build doesn't serve, so it showed as a broken image.

import 'leaflet/dist/leaflet.css'
import { MapContainer, TileLayer, Polyline, CircleMarker, Tooltip, Popup } from 'react-leaflet'
import type { MapPin, RouteLeg, RouteStop } from '@/lib/maps/route'
import { daysLabel } from '@/lib/maps/route'
import { TILE_REFERRER_POLICY, type TileSource } from '@/lib/maps/tiles'
import { CRUISE_COLOR, HOTEL_COLOR, SITE_COLOR, TAP_COLOR, travelStyles } from './travel-styles'

export interface MapTap { lat: number; lng: number; label: string }

export default function ItineraryMapCanvas({ stops, legs, pins, taps, tiles, height, color, words }: {
  stops: RouteStop[]; legs: RouteLeg[]; pins: MapPin[]; taps: MapTap[]; tiles: TileSource; height: number; color: string; words?: Record<string, string>
}) {
  const points: [number, number][] = [...stops.map(s => s.at), ...pins, ...taps].map(p => [p.lat, p.lng])
  const one = points.length === 1
  const styles = travelStyles(color)
  const say = (s: string) => words?.[s] ?? s
  const on = (days: number[]) => daysLabel(days).replace(/^Days?/, say)
  return (
    <div style={{ height }} className="relative z-0">
      <MapContainer
        // Bounds are read once, when the map is made: pins arrive after the route.
        key={points.length}
        {...(one ? { center: points[0], zoom: 10 } : { bounds: points, boundsOptions: { padding: [30, 30], maxZoom: 13 } })}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={false}
      >
        <TileLayer url={tiles.url} attribution={tiles.attribution} referrerPolicy={TILE_REFERRER_POLICY} />
        {legs.map((leg, i) => (
          <Polyline key={i} positions={[[leg.from.lat, leg.from.lng], [leg.to.lat, leg.to.lng]]}
            pathOptions={{ color: styles[leg.mode].color, weight: 3, opacity: 0.8, dashArray: styles[leg.mode].dash }} />
        ))}
        {stops.map(s => (
          <CircleMarker key={s.place} center={[s.at.lat, s.at.lng]} radius={8}
            pathOptions={{ color: '#fff', weight: 2, fillColor: s.cruise ? CRUISE_COLOR : color, fillOpacity: 1 }}>
            <Tooltip direction="top" offset={[0, -6]}>{say(s.place)}: {on(s.days)}</Tooltip>
          </CircleMarker>
        ))}
        {pins.map((p, i) => (
          <CircleMarker key={`pin-${i}`} center={[p.lat, p.lng]} radius={p.kind === 'hotel' ? 6 : 4.5}
            pathOptions={{ color: '#fff', weight: 1.5, fillColor: p.kind === 'hotel' ? HOTEL_COLOR : SITE_COLOR, fillOpacity: 1 }}>
            <Tooltip direction="top" offset={[0, -4]}>{say(p.name)}: {on(p.days)}</Tooltip>
          </CircleMarker>
        ))}
        {taps.map((t, i) => (
          <CircleMarker key={`tap-${i}`} center={[t.lat, t.lng]} radius={5}
            pathOptions={{ color: '#fff', weight: 1.5, fillColor: TAP_COLOR, fillOpacity: 1 }}>
            <Popup>{t.label}</Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  )
}
