'use client'

// The trip's route on a map (docs/integrations/LOCATIONS.md, stage A): one stop
// per place, a line for each way the party travels (road, flight, train, Nile
// cruise), the trip's hotels and sites, and the GPS points from guide and
// driver taps. The legend lists only what is on the map. Used on the trip page and the client's shared
// trip page.
//
// Shows nothing when no map picture service is set (lib/maps/tiles.ts) or no
// place on the trip has a known position. Places with no position are named
// under the map, never guessed.

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { Map as MapIcon, ChevronDown, ChevronUp } from 'lucide-react'
import { cityLocator, tripRoute, type MapCity, type MapDay, type MapPin } from '@/lib/maps/route'
import { mapTiles } from '@/lib/maps/tiles'
import { HOTEL_COLOR, SITE_COLOR, TAP_COLOR, TRAVEL_ORDER, travelStyles } from '@/components/maps/travel-styles'
import type { MapTap } from '@/components/maps/ItineraryMapCanvas'

export type { MapTap }

const Canvas = dynamic(() => import('@/components/maps/ItineraryMapCanvas'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-gray-100" />,
})

const NO_PINS: MapPin[] = []

const Dot = ({ color }: { color: string }) => <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: color }} />

export default function ItineraryMap({
  days, cities = [], pins = NO_PINS, taps = [], defaultExpanded = false, height = 380, color = '#647C47', title = 'Route map', forClient = false, words,
}: {
  days: MapDay[]
  /** Catalogue cities with positions; the fixed Egypt list is the fallback. */
  cities?: MapCity[]
  /** The trip's hotels and sites (lib/maps/trip-pins). */
  pins?: MapPin[]
  taps?: MapTap[]
  defaultExpanded?: boolean
  height?: number
  /** The land-route colour: the agency's brand colour on the client's page. */
  color?: string
  title?: string
  /** The client's page: transport still to be booked is a plain "Transfer". */
  forClient?: boolean
  /** The labels and places in the customer's language, by their English. */
  words?: Record<string, string>
}) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const tiles = useMemo(() => mapTiles(), [])
  const { stops, legs, missing } = useMemo(() => tripRoute(days, cityLocator(cities)), [days, cities])
  const styles = travelStyles(color)
  const say = (s: string) => words?.[s] ?? s

  if (!tiles || stops.length === 0) return null

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <button type="button" onClick={() => setExpanded(v => !v)}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors">
        <span className="flex items-center gap-2">
          <MapIcon className="w-4 h-4" style={{ color }} />
          <span className="text-sm font-semibold text-gray-900">{title}</span>
          <span className="text-xs text-gray-500">{say(stops.length === 1 ? '{n} stop' : '{n} stops').replace('{n}', String(stops.length))}</span>
        </span>
        {expanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
      </button>
      {expanded && (
        <>
          <Canvas stops={stops} legs={legs} pins={pins} taps={taps} tiles={tiles} height={height} color={color} words={words} />
          <div className="px-4 py-2.5 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
            {TRAVEL_ORDER.filter(m => legs.some(l => l.mode === m)).map(m => (
              <span key={m} className="flex items-center gap-1.5">
                <svg width="22" height="4" aria-hidden><line x1="0" y1="2" x2="22" y2="2" stroke={styles[m].color} strokeWidth="3" strokeDasharray={styles[m].dash} /></svg>
                {say(forClient && m === 'unset' ? 'Transfer' : styles[m].label)}
              </span>
            ))}
            {pins.some(p => p.kind === 'hotel') && <span className="flex items-center gap-1.5"><Dot color={HOTEL_COLOR} /> {say('Hotels')}</span>}
            {pins.some(p => p.kind === 'site') && <span className="flex items-center gap-1.5"><Dot color={SITE_COLOR} /> {say('Sites')}</span>}
            {taps.length > 0 && <span className="flex items-center gap-1.5"><Dot color={TAP_COLOR} /> {say('Guide and driver updates')}</span>}
            {missing.length > 0 && <span className="text-gray-500">{say('Not on the map yet:')} {missing.map(say).join(', ')}</span>}
          </div>
        </>
      )}
    </div>
  )
}
