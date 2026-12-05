// What the trip page shows for each person with the traveller: a label, the
// days, "with you today", and WhatsApp / call links that work from abroad.
// Pure, so the page and the tests read the same rules.

import { whatsappRecipient } from '@/lib/communication-utils'
import type { ClientTeamMember, ClientTripEvent } from '@/lib/itinerary-share'

export const TEAM_LABEL: Record<ClientTeamMember['type'], string> = {
  guide: 'Your guide',
  vehicle: 'Your driver',
  airport_staff: 'Airport assistance',
  hotel_staff: 'Hotel assistance',
  hotel: 'Hotel',
  restaurant: 'Restaurant',
  cruise: 'Cruise',
}

export const EVENT_LABEL: Record<ClientTripEvent['kind'], string> = {
  departed: 'Departed', en_route: 'En route', arrived: 'Arrived',
  picked_up: 'Picked up', dropped_off: 'Dropped off',
  checked_in: 'Checked in', checked_out: 'Checked out',
  completed: 'Completed', delayed: 'Running late',
}

/** People first (guide, driver, assistance), then places; the page shows the people. */
const PEOPLE: ClientTeamMember['type'][] = ['guide', 'vehicle', 'airport_staff', 'hotel_staff']
export const peopleOnly = (team: ClientTeamMember[]) =>
  team.filter(m => PEOPLE.includes(m.type)).sort((a, b) => PEOPLE.indexOf(a.type) - PEOPLE.indexOf(b.type) || String(a.startDate ?? '').localeCompare(String(b.startDate ?? '')))

/** YYYY-MM-DD on the company's calendar. */
export const dayIn = (d: Date, timeZone: string) => d.toLocaleDateString('en-CA', { timeZone })

export function withYouToday(m: Pick<ClientTeamMember, 'startDate' | 'endDate'>, today: string): boolean {
  return !!m.startDate && m.startDate.slice(0, 10) <= today && (!m.endDate || today <= m.endDate.slice(0, 10))
}

/** A local number ("010…") needs the country code or wa.me opens a chat with nobody. */
export function waHref(n: string | null, country: string | null): string | null {
  if (!n) return null
  const { phone } = whatsappRecipient(n, country)
  return phone ? `https://wa.me/${phone}` : null
}

/** The traveller dials from abroad: international form when the country is known. */
export function telHref(n: string | null, country: string | null): string | null {
  if (!n) return null
  const { phone } = whatsappRecipient(n, country)
  return `tel:${phone ? '+' + phone : n.replace(/\s+/g, '')}`
}
