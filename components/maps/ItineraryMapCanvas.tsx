'use client'

// The Leaflet part of the trip map. Loaded only in the browser (Leaflet needs
// `window`), through next/dynamic in ItineraryMap.tsx.
//
// Circle markers, not Leaflet's default pin: the default pin is an image the
// app's build doesn't serve, so it showed as a broken image.

import 'leaflet/dist/leaflet.css'
import { MapContainer, TileLayer, Polyline, CircleMarker, Tooltip, Popup } from 'react-leaflet'
import type { RouteStop, RouteSegment } from '@/lib/maps/route'
import { daysLabel } from '@/lib/maps/route'
import { TILE_REFERRER_POLICY, type TileSource } from '@/lib/maps/tiles'

export interface MapTap { lat: number; lng: number; label: string }

const CRUISE_COLOR = '#3B82F6'
const TAP_COLOR = '#D97706'

export default function ItineraryMapCanvas({ stops, segments, taps, tiles, height, color }: {
  stops: RouteStop[]; segments: RouteSegment[]; taps: MapTap[]; tiles: TileSource; height: number; color: string
}) {
  const points: [number, number][] = [
    ...stops.map(s => [s.at.lat, s.at.lng] as [number, number]),
    ...taps.map(t => [t.lat, t.lng] as [number, number]),
  ]
  const one = points.length === 1
  return (
    <div style={{ height }} className="relative z-0">
      <MapContainer
        {...(one ? { center: points[0], zoom: 10 } : { bounds: points, boundsOptions: { padding: [30, 30] } })}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={false}
      >
        <TileLayer url={tiles.url} attribution={tiles.attribution} referrerPolicy={TILE_REFERRER_POLICY} />
        {segments.map((seg, i) => (
          <Polyline key={i} positions={seg.points}
            pathOptions={{ color: seg.cruise ? CRUISE_COLOR : color, weight: 3, opacity: 0.75, dashArray: seg.cruise ? '8 6' : undefined }} />
        ))}
        {stops.map((s, i) => (
          <CircleMarker key={`${s.place}-${i}`} center={[s.at.lat, s.at.lng]} radius={7}
            pathOptions={{ color: '#fff', weight: 2, fillColor: s.cruise ? CRUISE_COLOR : color, fillOpacity: 1 }}>
            <Tooltip direction="top" offset={[0, -6]}>{daysLabel(s.days)}: {s.place}</Tooltip>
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
