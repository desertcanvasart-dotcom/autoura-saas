import type { ClientTeamMember, ClientTripEvent } from '@/lib/itinerary-share'
import { peopleOnly, withYouToday, waHref, telHref, dayIn } from '@/lib/trip-page/team-view'
import { TRIP_WORDS_EN, type TripWords } from '@/lib/customer-language/trip-words'
import t from './trip-story.module.css'

// "Who's with you" and "Live updates" on the trip page (docs/plans/TRIP-PAGE.md
// stage C): the guide, driver and assistance staff operations has confirmed
// on the trip, shown the moment they are confirmed (§7.4), with WhatsApp and
// call links; then the latest checkpoints. Behind the door check, like the
// rest of the booked trip.

/** "14 November – 16 November", from calendar dates (no clock shift). */
function span(a: string | null, b: string | null, locale: string): string {
  const f = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' })
  if (!a) return ''
  return b && b.slice(0, 10) !== a.slice(0, 10) ? `${f(a)} – ${f(b)}` : f(a)
}

const TEAM_WORD = {
  guide: 'teamGuide', vehicle: 'teamDriver', airport_staff: 'teamAirport', hotel_staff: 'teamHotelStaff',
  hotel: 'teamHotel', restaurant: 'teamRestaurant', cruise: 'teamCruise',
} as const satisfies Record<ClientTeamMember['type'], keyof TripWords>
const EVENT_WORD = {
  departed: 'evDeparted', en_route: 'evEnRoute', arrived: 'evArrived', picked_up: 'evPickedUp', dropped_off: 'evDroppedOff',
  checked_in: 'evCheckedIn', checked_out: 'evCheckedOut', completed: 'evCompleted', delayed: 'evDelayed',
} as const satisfies Record<ClientTripEvent['kind'], keyof TripWords>

export default function TripTeam({ team, events, operatingCountry, timeZone, w = TRIP_WORDS_EN, locale = 'en-GB' }: {
  team: ClientTeamMember[]
  events: ClientTripEvent[]
  operatingCountry: string | null
  timeZone: string
  /** The page's language (lib/customer-language/trip-words). */
  w?: TripWords
  locale?: string
}) {
  const people = peopleOnly(team)
  if (people.length === 0 && events.length === 0) return null
  const today = dayIn(new Date(), timeZone)
  const when = (iso: string) => {
    try {
      const d = new Date(iso)
      return dayIn(d, timeZone) === today
        ? d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone })
        : d.toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone })
    } catch { return iso }
  }

  return (
    <div className={t.team}>
      {people.length > 0 && (
        <>
          <h3 className={t.teamTitle}>{w.whoWithYou}</h3>
          <ul className={t.teamList}>
            {people.map((m, i) => {
              const wa = waHref(m.whatsapp ?? (m.type === 'vehicle' ? m.phone : null), operatingCountry)
              const tel = telHref(m.phone, operatingCountry)
              return (
                <li key={i} className={t.teamCard}>
                  {m.photoUrl
                    // eslint-disable-next-line @next/next/no-img-element -- the company's own staff photo
                    ? <img src={m.photoUrl} alt="" className={t.teamPhoto} />
                    : <span className={t.teamInitial} aria-hidden>{(m.type === 'vehicle' && m.driverName ? m.driverName : m.name).charAt(0)}</span>}
                  <div className={t.teamBody}>
                    <p className={t.teamRole}>{w[TEAM_WORD[m.type]]}</p>
                    <p className={t.teamName}>{m.type === 'vehicle' && m.driverName ? m.driverName : m.name}</p>
                    {m.type === 'vehicle' && m.driverName && <p className={t.teamMeta}>{m.name}</p>}
                    <p className={t.teamMeta}>
                      {span(m.startDate, m.endDate, locale)}
                      {withYouToday(m, today) && <span className={t.teamToday}>{w.withYouToday}</span>}
                    </p>
                    {(wa || tel) && (
                      <p className={t.teamLinks}>
                        {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={t.teamLink}>WhatsApp</a>}
                        {tel && <a href={tel} className={t.teamLink}>{w.call}</a>}
                      </p>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {events.length > 0 && (
        <>
          <h3 className={t.teamTitle}>{w.liveUpdates}</h3>
          <ol className={t.updates}>
            {events.slice(0, 10).map((e, i) => (
              <li key={i} className={t.update}>
                <span><strong>{e.teamMemberName || w.yourTeam}</strong> · {w[EVENT_WORD[e.kind]]}</span>
                <span className={t.updateWhen}>
                  {e.lat !== null && e.lng !== null && (
                    <a href={`https://www.google.com/maps?q=${e.lat},${e.lng}`} target="_blank" rel="noopener noreferrer">{w.map}</a>
                  )}
                  {when(e.occurredAt)}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
