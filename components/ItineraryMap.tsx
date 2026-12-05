'use client'

// The trip's route on a map (docs/integrations/LOCATIONS.md, stage A): one stop
// per place in the order the trip goes, cruise legs dashed, and the GPS points
// from guide and driver taps. Used on the trip page and the client's shared
// trip page.
//
// Shows nothing when no map picture service is set (lib/maps/tiles.ts) or no
// place on the trip has a known position. Places with no position are named
// under the map, never guessed.

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { Map as MapIcon, ChevronDown, ChevronUp, Ship } from 'lucide-react'
import { cityLocator, routeStops, routeSegments, type MapCity, type MapDay } from '@/lib/maps/route'
import { mapTiles } from '@/lib/maps/tiles'
import type { MapTap } from '@/components/maps/ItineraryMapCanvas'

export type { MapTap }

const Canvas = dynamic(() => import('@/components/maps/ItineraryMapCanvas'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-gray-100" />,
})

export default function ItineraryMap({
  days, cities = [], taps = [], defaultExpanded = false, height = 380, color = '#647C47', title = 'Route map',
}: {
  days: MapDay[]
  /** Catalogue cities with positions; the fixed Egypt list is the fallback. */
  cities?: MapCity[]
  taps?: MapTap[]
  defaultExpanded?: boolean
  height?: number
  /** The land-route colour: the agency's brand colour on the client's page. */
  color?: string
  title?: string
}) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const tiles = useMemo(() => mapTiles(), [])
  const { stops, missing } = useMemo(() => routeStops(days, cityLocator(cities)), [days, cities])
  const segments = useMemo(() => routeSegments(stops), [stops])

  if (!tiles || stops.length === 0) return null
  const hasCruise = stops.some(s => s.cruise)

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <button type="button" onClick={() => setExpanded(v => !v)}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors">
        <span className="flex items-center gap-2">
          <MapIcon className="w-4 h-4" style={{ color }} />
          <span className="text-sm font-semibold text-gray-900">{title}</span>
          <span className="text-xs text-gray-500">{stops.length} stop{stops.length === 1 ? '' : 's'}</span>
        </span>
        {expanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
      </button>
      {expanded && (
        <>
          <Canvas stops={stops} segments={segments} taps={taps} tiles={tiles} height={height} color={color} />
          <div className="px-4 py-2.5 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
            <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 inline-block" style={{ background: color }} /> By road</span>
            {hasCruise && <span className="flex items-center gap-1.5"><Ship className="w-3 h-3 text-blue-500" /> Nile cruise</span>}
            {taps.length > 0 && <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full inline-block bg-amber-600" /> Guide and driver updates</span>}
            {missing.length > 0 && <span className="text-gray-500">Not on the map yet: {missing.join(', ')}</span>}
          </div>
        </>
      )}
    </div>
  )
}
