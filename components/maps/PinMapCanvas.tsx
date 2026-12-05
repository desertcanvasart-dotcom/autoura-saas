'use client'

// The clickable map inside the position picker. Browser only (Leaflet needs
// `window`); loaded through next/dynamic in PositionPicker.tsx.

import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import { MapContainer, TileLayer, CircleMarker, useMap, useMapEvents } from 'react-leaflet'
import type { Position } from '@/lib/maps/position'
import { TILE_REFERRER_POLICY, type TileSource } from '@/lib/maps/tiles'

function ClickToPin({ onPick }: { onPick: (p: Position) => void }) {
  useMapEvents({ click: e => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) })
  return null
}

/** Re-centre on the pin when it moves from outside the map (a search or a pasted link). */
function Follow({ at }: { at: Position | null }) {
  const map = useMap()
  useEffect(() => {
    if (at && !map.getBounds().pad(-0.2).contains([at.lat, at.lng])) map.setView([at.lat, at.lng], Math.max(map.getZoom(), 15))
  }, [at, map])
  return null
}

export default function PinMapCanvas({ at, fallback, tiles, onPick, height = 260 }: {
  at: Position | null
  /** Where to look when there's no pin yet (the city's position). */
  fallback: Position | null
  tiles: TileSource
  onPick: (p: Position) => void
  height?: number
}) {
  const centre = at ?? fallback ?? { lat: 26.8, lng: 30.8 }
  return (
    <div style={{ height }} className="relative z-0 rounded-lg overflow-hidden border border-gray-200">
      <MapContainer center={[centre.lat, centre.lng]} zoom={at ? 15 : fallback ? 12 : 5} style={{ height: '100%', width: '100%', cursor: 'crosshair' }}>
        <TileLayer url={tiles.url} attribution={tiles.attribution} referrerPolicy={TILE_REFERRER_POLICY} />
        <ClickToPin onPick={onPick} />
        <Follow at={at} />
        {at && <CircleMarker center={[at.lat, at.lng]} radius={8} pathOptions={{ color: '#fff', weight: 2, fillColor: '#DC2626', fillOpacity: 1 }} />}
      </MapContainer>
    </div>
  )
}
