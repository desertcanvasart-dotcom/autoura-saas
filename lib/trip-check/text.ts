// What each check says, on the booking's card and the dashboard alike.

import { ENGLISH, msg, type Words } from '@/lib/i18n/core'
import { PASSPORT_MONTHS, TRIP_CHECK_TYPES, type TripCheckType } from '@/lib/trip-check/rules'

export const isTripCheckType = (type: string): type is TripCheckType => (TRIP_CHECK_TYPES as readonly string[]).includes(type)

const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)

/** The problem, in words. `day` writes a date the way the screen does. */
export function checkText(type: TripCheckType, d: Record<string, unknown>, { t, tn }: Words = ENGLISH, day: (iso: string) => string = iso => iso): string {
  // How many is not always known: "Some hotels or cruises…".
  const some = n(d.count) ? undefined : { count: t('Some') }
  // "Some" is several: French would read 0 as one.
  const many = n(d.count) || 2
  const deadline = d.deadline ? { day: day(String(d.deadline)) } : null
  switch (type) {
    case 'balance_due':
      if (d.deposit) return deadline ? t('Deposit not paid yet: due {day}', deadline) : t('Deposit not paid yet')
      if (d.overdue) return deadline ? t('Balance overdue since {day}', deadline) : t('Balance overdue')
      return deadline ? t('Balance due by {day}', deadline) : t('Balance due before departure')
    case 'travellers_missing':
      return n(d.entered) === 0 ? t('No travellers entered yet') : t('Travellers entered: {entered} of {expected}', { entered: n(d.entered), expected: n(d.expected) })
    case 'details_missing':
      return t('Traveller details: {complete} of {total} complete', { complete: n(d.complete), total: n(d.total) })
    case 'passport_expiring':
      return tn(many, { one: '{count} passport expires less than {months} months after the trip', other: '{count} passports expire less than {months} months after the trip' }, { months: PASSPORT_MONTHS, ...some })
    case 'traveller_needs':
      return tn(many, { one: '{count} traveller has diet, mobility or medical needs: tell the suppliers', other: '{count} travellers have diet, mobility or medical needs: tell the suppliers' }, some)
    case 'flights_missing': {
      const missing = Array.isArray(d.missing) ? d.missing : []
      if (missing.length !== 1) return t('Arrival and departure flights are missing or not complete')
      return missing[0] === 'arrival' ? t('The arrival flight is missing or not complete') : t('The departure flight is missing or not complete')
    }
    case 'no_guide':
      return t('No guide assigned')
    case 'stay_not_asked':
      return tn(many, { one: '{count} hotel or cruise not asked yet', other: '{count} hotels or cruises not asked yet' }, some)
    case 'stay_not_confirmed':
      return tn(many, { one: '{count} hotel or cruise has not confirmed', other: '{count} hotels or cruises have not confirmed' }, some)
    case 'guide_not_asked':
      return tn(many, { one: '{count} guide service not asked yet', other: '{count} guide services not asked yet' }, some)
    case 'guide_not_confirmed':
      return tn(many, { one: '{count} guide service not confirmed', other: '{count} guide services not confirmed' }, some)
    case 'car_not_asked':
      return tn(many, { one: '{count} car service not asked yet', other: '{count} car services not asked yet' }, some)
    case 'car_not_confirmed':
      return tn(many, { one: '{count} car service not confirmed', other: '{count} car services not confirmed' }, some)
    case 'supplier_declined':
      return tn(many, { one: '{count} service was declined or got no reply', other: '{count} services were declined or got no reply' }, some)
    case 'service_details_missing':
      return tn(many, { one: '{count} car service has no time or pickup place', other: '{count} car services have no time or pickup place' }, some)
    case 'double_booked': {
      const text = t('{name} is also on {trip} the same day', { name: String(d.name || t('Someone')), trip: String(d.trip || t('another trip')) })
      return n(d.count) > 1 ? `${text} ${t('(and {count} more)', { count: n(d.count) - 1 })}` : text
    }
  }
}

/** The same check when there is nothing wrong. */
export const CHECK_FINE: Record<TripCheckType, string> = {
  balance_due: msg('Nothing left to pay'),
  travellers_missing: msg('All travellers entered'),
  details_missing: msg('Passport numbers and birth dates complete'),
  passport_expiring: msg('Passports valid long enough'),
  traveller_needs: msg('Traveller needs passed on'),
  flights_missing: msg('Flights and times known'),
  no_guide: msg('Guide assigned'),
  stay_not_asked: msg('Hotels and cruises asked'),
  stay_not_confirmed: msg('Hotels and cruises confirmed'),
  guide_not_asked: msg('Guides asked'),
  guide_not_confirmed: msg('Guides confirmed'),
  car_not_asked: msg('Cars asked'),
  car_not_confirmed: msg('Cars confirmed'),
  supplier_declined: msg('No supplier declined'),
  service_details_missing: msg('Cars have a time and pickup place'),
  double_booked: msg('Nobody is double booked'),
}
