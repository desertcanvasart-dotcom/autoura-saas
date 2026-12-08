// How each way of travelling looks on the trip map. The legend and the lines
// share it, so they cannot disagree.

import type { TravelMode } from '@/lib/maps/route'

export interface TravelStyle { label: string; color: string; dash?: string }

export const HOTEL_COLOR = '#DC2626'
export const SITE_COLOR = '#D97706'
export const TAP_COLOR = '#7C3AED'
export const CRUISE_COLOR = '#2563EB'

/** `road` takes the company's colour. Dashes differ too: colour alone is not enough. */
export function travelStyles(road: string): Record<TravelMode, TravelStyle> {
  return {
    road: { label: 'By road', color: road },
    flight: { label: 'Flight', color: '#DB2777', dash: '2 8' },
    train: { label: 'Train', color: '#4B5563', dash: '14 5' },
    cruise: { label: 'Nile cruise', color: CRUISE_COLOR, dash: '8 6' },
    unset: { label: 'Transport not set', color: '#9CA3AF', dash: '3 6' },
  }
}

export const TRAVEL_ORDER: TravelMode[] = ['road', 'flight', 'train', 'cruise', 'unset']
