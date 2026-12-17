// What each check says, on the booking's card and the dashboard alike.

import { PASSPORT_MONTHS, TRIP_CHECK_TYPES, type TripCheckType } from '@/lib/trip-check/rules'

export const isTripCheckType = (type: string): type is TripCheckType => (TRIP_CHECK_TYPES as readonly string[]).includes(type)

const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)
const some = (v: unknown, one: string, many: string) => (n(v) === 1 ? `1 ${one}` : `${n(v) || 'Some'} ${many}`)

/** The problem, in words. */
export function checkText(type: TripCheckType, d: Record<string, unknown>): string {
  switch (type) {
    case 'balance_due':
      if (d.deposit) return `Deposit not paid yet${d.deadline ? `: due ${d.deadline}` : ''}`
      return d.overdue
        ? `Balance overdue${d.deadline ? ` since ${d.deadline}` : ''}`
        : `Balance due${d.deadline ? ` by ${d.deadline}` : ' before departure'}`
    case 'travellers_missing':
      return n(d.entered) === 0 ? 'No travellers entered yet' : `Travellers entered: ${d.entered} of ${d.expected}`
    case 'details_missing':
      return `Traveller details: ${d.complete} of ${d.total} complete`
    case 'passport_expiring':
      return `${some(d.count, 'passport expires', 'passports expire')} less than ${PASSPORT_MONTHS} months after the trip`
    case 'traveller_needs':
      return `${some(d.count, 'traveller has', 'travellers have')} diet, mobility or medical needs: tell the suppliers`
    case 'flights_missing': {
      const missing = Array.isArray(d.missing) ? d.missing : []
      return missing.length === 1 ? `The ${missing[0]} flight is missing or not complete` : 'Arrival and departure flights are missing or not complete'
    }
    case 'no_guide':
      return 'No guide assigned'
    case 'stay_not_asked':
      return `${some(d.count, 'hotel or cruise', 'hotels or cruises')} not asked yet`
    case 'stay_not_confirmed':
      return `${some(d.count, 'hotel or cruise has', 'hotels or cruises have')} not confirmed`
    case 'guide_not_asked':
      return `${some(d.count, 'guide service', 'guide services')} not asked yet`
    case 'guide_not_confirmed':
      return `${some(d.count, 'guide service', 'guide services')} not confirmed`
    case 'car_not_asked':
      return `${some(d.count, 'car service', 'car services')} not asked yet`
    case 'car_not_confirmed':
      return `${some(d.count, 'car service', 'car services')} not confirmed`
    case 'supplier_declined':
      return `${some(d.count, 'service was', 'services were')} declined or got no reply`
    case 'service_details_missing':
      return `${some(d.count, 'car service has', 'car services have')} no time or pickup place`
    case 'double_booked':
      return `${d.name || 'Someone'} is also on ${d.trip || 'another trip'} the same day${n(d.count) > 1 ? ` (and ${n(d.count) - 1} more)` : ''}`
  }
}

/** The same check when there is nothing wrong. */
export const CHECK_FINE: Record<TripCheckType, string> = {
  balance_due: 'Nothing left to pay',
  travellers_missing: 'All travellers entered',
  details_missing: 'Passport numbers and birth dates complete',
  passport_expiring: 'Passports valid long enough',
  traveller_needs: 'Traveller needs passed on',
  flights_missing: 'Flights and times known',
  no_guide: 'Guide assigned',
  stay_not_asked: 'Hotels and cruises asked',
  stay_not_confirmed: 'Hotels and cruises confirmed',
  guide_not_asked: 'Guides asked',
  guide_not_confirmed: 'Guides confirmed',
  car_not_asked: 'Cars asked',
  car_not_confirmed: 'Cars confirmed',
  supplier_declined: 'No supplier declined',
  service_details_missing: 'Cars have a time and pickup place',
  double_booked: 'Nobody is double booked',
}
