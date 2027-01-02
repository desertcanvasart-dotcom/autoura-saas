import { effectiveItineraryTotal, totalWithBookingExtras } from '@/lib/itinerary-client-total'
import { createClient } from '@supabase/supabase-js'
import { notFound, redirect } from 'next/navigation'
import { openTripLinkForItinerary } from '@/lib/trip-page/one-link'
import { pageAllowedHere } from '@/lib/customer-page/host-check'
import {
  isValidShareToken,
  toClientTripMessages,
  type ClientItinerary,
  type ClientTeamMember,
  type ClientTripEvent,
  type ClientTripMessage,
} from '@/lib/itinerary-share'
import { hideNamesInText, loadPropertyNameRule } from '@/lib/customer-page/property-names'
import { loadItineraryCompleteness } from '@/lib/pricing/itinerary-completeness'
import { sharePriceDecision } from '@/lib/itineraries/share-approval'
import { recordEvent, viewIsNewVisit } from '@/lib/events/record'
import { whatsappRecipient } from '@/lib/communication-utils'
import { loadCustomerLook } from '@/lib/customer-page/load-look'
import type { CustomerLook } from '@/lib/customer-page/look'
import CustomerFrame, { customerStyles as cs } from '@/components/customer-page/CustomerFrame'
import ReportProblem from '@/components/customer-page/ReportProblem'
import { loadTripTeam } from '@/lib/trip-page/team'
import TripChat from './TripChat'
import ItineraryMap from '@/components/ItineraryMap'
import type { MapCity, MapDay, MapPin } from '@/lib/maps/route'
import { dayTickets } from '@/lib/maps/travel'
import { loadTripPins } from '@/lib/maps/trip-pins'
import { clientTrip } from '@/lib/itineraries/client-trip'
import { sharePageWording, shareTexts } from '@/lib/itineraries/language'
import { sayer, type TripWording } from '@/lib/itineraries/wording'
import { mapWords } from '@/lib/customer-language/itinerary-words'
import { TRIP_WORDS, TRIP_WORDS_EN } from '@/lib/customer-language/trip-words'
import { contractLanguage } from '@/lib/customer-language/contract-words'
import { travellerPageWords } from '@/lib/customer-language/traveller-page-words'
import type { RoadTimeRow } from '@/lib/maps/road-times'

// ============================================
// THE SHAREABLE ITINERARY PAGE — public, token-gated
// ============================================
// A traveller's view of their trip: branded with the operator's logo and
// color, readable on a phone, current every time it is opened.
//
// Security shape (see migration 253):
//   * Public via middleware allowlist, but only for a token that resolves to
//     an UNREVOKED share — everything else is a plain 404, indistinguishable
//     from a URL that never existed.
//   * All reads use the service role HERE, server-side; nothing on this page
//     ships a Supabase client to the browser.
//   * Data crosses the boundary only through toClientItinerary(), an
//     allowlist projection with tests proving the cost base cannot survive it.

export const dynamic = 'force-dynamic'
// Private link: never in a search engine (lib/seo/token-links.js sends the header too).
export const metadata = { robots: { index: false, follow: false } }

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )
}

interface Operator {
  name: string
  logoUrl: string | null
  brandHex: string
  email: string | null
  phone: string | null
  website: string | null
  /** IANA zone the trip's times are shown in. */
  timeZone: string
  /** Settings → Organization: completes local numbers (trunk 0) for wa.me / tel:. */
  operatingCountry: string | null
}

async function loadShare(token: string): Promise<{ look: CustomerLook; itinerary: ClientItinerary; wording: TripWording | null; operator: Operator; team: ClientTeamMember[]; events: ClientTripEvent[]; messages: ClientTripMessage[]; mapCities: MapCity[]; mapDays: MapDay[]; mapPins: MapPin[] } | null> {
  if (!isValidShareToken(token)) return null
  const supabase = admin()

  const { data: share } = await supabase
    .from('itinerary_shares')
    .select('id, itinerary_id, tenant_id, revoked_at, view_count, last_viewed_at, incomplete_approved_gaps')
    .eq('token', token)
    .maybeSingle()
  if (!share || share.revoked_at) return null
  // On a company's trip address, only its own pages (lib/customer-page/hosts.ts).
  if (!(await pageAllowedHere(supabase as never, share.tenant_id))) return null

  const [
    { data: itinerary }, { data: days }, { data: stayLines }, { data: tenant }, tripTeam,
    { data: messageRows }, { data: cityRows },
  ] = await Promise.all([
    supabase.from('itineraries').select('*').eq('id', share.itinerary_id).maybeSingle(),
    supabase.from('itinerary_days').select('*').eq('itinerary_id', share.itinerary_id),
    // The night's hotel or ship. EXPLICIT columns: these rows also carry
    // costs and supplier ids, which must never reach this page's process.
    // Only the resolved NAME is put on the day below.
    // By the trip's DAYS: itinerary_services.itinerary_id is not set by the
    // AI generator or the editor, so hotel and ship names went missing.
    (async () => {
      const { data: dayRows } = await supabase.from('itinerary_days').select('id').eq('itinerary_id', share.itinerary_id)
      const dayIds = (dayRows ?? []).map((d: { id: string }) => d.id)
      if (dayIds.length === 0) return { data: [] as Array<{ itinerary_day_id: string; service_type: string; service_name: string; supplier_name: string | null; description: string | null; rate_table: string | null; rate_id: string | null }> }
      return supabase
        .from('itinerary_services')
        .select('itinerary_day_id, service_type, service_name, supplier_name, description, rate_table, rate_id')
        .in('itinerary_day_id', dayIds)
        .in('service_type', ['accommodation', 'hotel', 'cruise'])
    })(),
    supabase
      .from('tenants')
      .select('company_name, logo_url, primary_color, contact_email, company_phone, company_website, timezone, operating_country')
      .eq('id', share.tenant_id)
      .maybeSingle(),
    // Guide, driver and the rest of the team: confirmed assignments, their
    // contacts and the checkpoint log (lib/trip-page/team, shared with /q).
    loadTripTeam(supabase, share.tenant_id, share.itinerary_id),
    // The trip thread (mig 291) — explicit columns; ids, team_member_id and
    // is_read are internal and are not even fetched for this page.
    supabase
      .from('trip_messages')
      .select('direction, content, sender_name, created_at')
      .eq('itinerary_id', share.itinerary_id)
      .order('created_at', { ascending: false })
      .limit(50),
    // City positions for the route map: public facts from the shared catalogue.
    supabase
      .from('destination_cities')
      .select('name, aliases, lat, lng')
      .eq('is_active', true)
      .not('lat', 'is', null),
  ])
  if (!itinerary) return null

  // Engagement signal, best-effort — a failed count must never break the page.
  // Read-modify-write is fine at this fidelity; it is a signal, not a ledger.
  supabase
    .from('itinerary_shares')
    .update({ view_count: (share.view_count ?? 0) + 1, last_viewed_at: new Date().toISOString() })
    .eq('id', share.id)
    .then(() => {}, () => {})

  // itinerary.viewed for the company's webhooks (lib/events) — a new visit,
  // not every reload. Best-effort and off unless the company has a receiver.
  if (viewIsNewVisit(share.last_viewed_at, new Date())) {
    void recordEvent(supabase as never, {
      companyId: share.tenant_id, type: 'itinerary.viewed', entityTable: 'itinerary_shares', entityId: share.id,
    })
  }

  // The price is re-checked on EVERY view, not only when the link was made
  // (migration 364). A service that lost its cost after the link went out —
  // or one added since — withholds the total until an operator approves it
  // again. The itinerary itself still shows. Fails closed: if the services
  // cannot be read, the price is withheld.
  const lines = await loadItineraryCompleteness(supabase, share.itinerary_id, share.tenant_id)
  // The client total from the services — the same figure the email and
  // WhatsApp sends quote. itineraries.total_cost is a cache that can be 0 or
  // stale, so a traveller could see two different prices.
  const tripTotal = lines.ok
    ? effectiveItineraryTotal(itinerary as { total_cost: number | string | null; margin_percent: unknown; sale: unknown }, lines.services)
    : (itinerary as { total_cost?: unknown }).total_cost
  // Plus the confirmed extras on the trip's booking (bookings.extras_total).
  const { data: bookings } = await supabase
    .from('bookings')
    .select('status, currency, extras_total')
    .eq('itinerary_id', share.itinerary_id)
    .eq('tenant_id', share.tenant_id)
  const clientTotal = totalWithBookingExtras(tripTotal, (itinerary as { currency?: string | null }).currency, bookings)
  const priceDecision = sharePriceDecision({
    status: (itinerary as { status?: string | null }).status,
    totalCost: clientTotal,
    currency: (itinerary as { currency?: string | null }).currency,
    completeness: lines.ok ? lines.completeness : null,
    approvedGaps: (share as { incomplete_approved_gaps?: unknown }).incomplete_approved_gaps,
  })

  // "About 3h30 by road from Luxor" on the days that drive (lib/maps/day-drives),
  // with the company's own road times where it keeps them (migration 497).
  const { data: roadRows } = await supabase
    .from('road_times').select('city_a, city_b, km, minutes').eq('tenant_id', share.tenant_id)
  // A flight day often says so only in its flight line: which days have one.
  // Explicit columns: these rows carry costs, which never reach this page.
  const dayIds = (days ?? []).map(d => d.id)
  const { data: ticketRows } = dayIds.length
    ? await supabase.from('itinerary_services').select('itinerary_day_id, service_type, service_name').in('itinerary_day_id', dayIds)
    : { data: [] as Array<{ itinerary_day_id: string; service_type: string; service_name: string }> }
  // The company's website look (Settings → Customer pages, migration 498):
  // the same frame, colours and typefaces as its quote page.
  const look = await loadCustomerLook(supabase as never, share.tenant_id)
  const brandHex = look.palette.primary
  // Hotel and ship names, or only their category until the deposit is paid
  // (docs/plans/HOTEL-CATEGORIES.md): every name below goes through it.
  const nameRule = await loadPropertyNameRule(supabase as never, share.tenant_id, { itineraryId: share.itinerary_id })

  const trip = clientTrip({
    // A withheld price does not reach the projection at all, so it cannot
    // be rendered by accident.
    itinerary: priceDecision.show ? { ...itinerary, total_cost: clientTotal } : { ...itinerary, total_cost: null },
    days: days ?? [], stayLines: stayLines ?? [], ticketLines: ticketRows ?? [], roadRows: (roadRows ?? []) as RoadTimeRow[], nameRule,
  })
  // A hotel's pin gives the hotel away: none until names are shown.
  const mapPins = (await loadTripPins(supabase as never, share.tenant_id, share.itinerary_id).catch(() => []))
    .filter(p => !nameRule.hide || p.kind !== 'hotel')

  return {
    look,
    itinerary: trip,
    // The customer's language, once every sentence of this page is approved in it.
    wording: await sharePageWording(supabase as never, share.tenant_id, share.itinerary_id, () => shareTexts(trip, mapPins)),
    mapCities: (cityRows ?? []) as MapCity[],
    // Only what the map draws from: no costs, suppliers or notes.
    mapDays: (days ?? []).map((d): MapDay => ({
      day_number: d.day_number, title: hideNamesInText(d.title, nameRule), city: d.city, overnight_city: hideNamesInText(d.overnight_city, nameRule),
      is_cruise_day: d.is_cruise_day, day_type: d.day_type, intercity: d.intercity, transport_type: d.transport_type,
      tickets: dayTickets((ticketRows ?? []).filter(r => r.itinerary_day_id === d.id)),
    })),
    mapPins,
    messages: toClientTripMessages((messageRows ?? []) as Array<Record<string, unknown>>),
    events: tripTeam.events,
    team: tripTeam.team,
    operator: {
      name: tenant?.company_name || '',
      logoUrl: tenant?.logo_url || null,
      brandHex,
      email: tenant?.contact_email || null,
      phone: tenant?.company_phone || null,
      website: tenant?.company_website || null,
      // The agency's own clock (Settings). This page renders on a UTC server:
      // a 09:00 Cairo check-in showed as "07:00", and "today" was UTC's.
      timeZone: validTimeZone((tenant as { timezone?: string | null } | null)?.timezone) ?? 'UTC',
      operatingCountry: (tenant as { operating_country?: string | null } | null)?.operating_country ?? null,
    },
  }
}

async function tripPageForShare(token: string): Promise<string | null> {
  if (!isValidShareToken(token)) return null
  const supabase = admin()
  const { data: share } = await supabase
    .from('itinerary_shares')
    .select('itinerary_id, tenant_id, revoked_at')
    .eq('token', token)
    .maybeSingle()
  if (!share || share.revoked_at) return null
  return openTripLinkForItinerary(supabase as never, share.tenant_id, share.itinerary_id, new Date()).catch(() => null)
}

function validTimeZone(tz: string | null | undefined): string | null {
  if (!tz) return null
  try { new Intl.DateTimeFormat('en-GB', { timeZone: tz }); return tz } catch { return null }
}

function fmtDate(d: string | null, locale: string): string {
  if (!d) return ''
  try {
    return new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
  } catch {
    return d
  }
}


export default async function SharedItineraryPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  // One link (docs/plans/TRIP-PAGE.md stage C): when a client quote made from
  // this itinerary has a page that still opens, the customer goes there.
  const tripToken = await tripPageForShare(token)
  if (tripToken) redirect(`/q/${tripToken}`)
  const data = await loadShare(token)
  if (!data) notFound()

  const { look, itinerary: it, wording, operator: op, team, events, messages, mapCities, mapDays, mapPins } = data
  const { phrase, say, lines, title, road, party, money, locale } = sayer(wording)
  const language = contractLanguage(wording?.language)
  const date = (d: string | null) => fmtDate(d, locale)
  const EVENT_LABEL: Record<ClientTripEvent['kind'], string> = {
    departed: 'Departed', en_route: 'En route', arrived: 'Arrived',
    picked_up: 'Picked up', dropped_off: 'Dropped off',
    checked_in: 'Checked in', checked_out: 'Checked out',
    completed: 'Completed', delayed: 'Running late',
  }
  const timeZone = op.timeZone
  // YYYY-MM-DD on the agency's calendar.
  const dayIn = (d: Date) => d.toLocaleDateString('en-CA', { timeZone })
  const fmtTime = (iso: string) => {
    try {
      const d = new Date(iso)
      const sameDay = dayIn(d) === todayStr
      return sameDay
        ? d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone })
        : d.toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone })
    } catch { return iso }
  }
  const todayStr = dayIn(new Date())
  const withYouToday = (m: ClientTeamMember) =>
    !!m.startDate && m.startDate <= todayStr && (!m.endDate || todayStr <= m.endDate)
  // Guides' and drivers' numbers are often saved locally ("010…"): wa.me needs
  // the country code, or it opens a chat with nobody. No link when no country
  // can complete the number (lib/communication-utils whatsappRecipient).
  const waLink = (n: string) => {
    const { phone } = whatsappRecipient(n, op.operatingCountry)
    return phone ? `https://wa.me/${phone}` : null
  }
  // A traveller's phone is usually foreign: dial in international form too.
  const telLink = (n: string) => {
    const { phone } = whatsappRecipient(n, op.operatingCountry)
    return `tel:${phone ? '+' + phone : n.replace(/\s+/g, '')}`
  }
  const TEAM_META: Record<ClientTeamMember['type'], { emoji: string; label: string }> = {
    guide: { emoji: '🧭', label: 'Your guide' },
    vehicle: { emoji: '🚐', label: 'Your driver' },
    airport_staff: { emoji: '🛬', label: 'Airport assistance' },
    hotel_staff: { emoji: '🛎', label: 'Hotel assistance' },
    hotel: { emoji: '🏨', label: 'Hotel' },
    restaurant: { emoji: '🍽', label: 'Restaurant' },
    cruise: { emoji: '🚢', label: 'Cruise' },
  }
  const travellers = it.numAdults + it.numChildren

  return (
    <CustomerFrame look={look} lang={language} words={travellerPageWords(language)}>
      <div style={{ ['--brand' as string]: op.brandHex }}>
      {/* Header, in the company's website look */}
      <section className={cs.hero} style={{ paddingBottom: 24 }}>
        <div className={cs.narrow}>
          <p className={cs.eyebrow}>{phrase('Your itinerary')}{it.code ? ` · ${it.code}` : ''}</p>
          <h1 className={cs.display}>{say(it.tripName)}</h1>
          <div className={cs.facts}>
            {it.startDate && <span className={cs.fact}>{phrase('Dates')}<strong>{date(it.startDate)}{it.endDate ? ` – ${date(it.endDate)}` : ''}</strong></span>}
            {it.totalDays ? <span className={cs.fact}>{phrase('Length')}<strong>{phrase('{n} days', { n: it.totalDays })}</strong></span> : null}
            {travellers > 0 && <span className={cs.fact}>{phrase('Travellers')}<strong>{it.party ? party(it.party) : travellers}</strong></span>}
            {it.tier && <span className={cs.fact}>{phrase('Service level')}<strong>{say(it.tier.charAt(0).toUpperCase() + it.tier.slice(1))}</strong></span>}
          </div>
        </div>
      </section>

      {/* Days */}
      <div className="max-w-3xl mx-auto px-5 pb-12">
        <div className="mb-6">
          <ItineraryMap
            defaultExpanded
            forClient
            title={phrase('Your route')}
            color={op.brandHex}
            cities={mapCities}
            days={mapDays}
            pins={mapPins}
            words={mapWords(language, { days: mapDays, pins: mapPins }, say)}
            taps={events.filter(e => e.lat !== null && e.lng !== null).map(e => ({
              lat: e.lat as number, lng: e.lng as number,
              label: `${e.teamMemberName || phrase('Your team')} — ${phrase(EVENT_LABEL[e.kind])} · ${fmtTime(e.occurredAt)}`,
            }))}
          />
        </div>
        <ol className="space-y-6">
          {it.days.map((day) => (
            <li key={day.dayNumber} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="flex items-baseline gap-3 px-5 pt-4">
                <span
                  className="shrink-0 w-9 h-9 rounded-full text-white text-sm font-bold flex items-center justify-center"
                  style={{ background: op.brandHex }}
                >
                  {day.dayNumber}
                </span>
                <div className="min-w-0">
                  <h2 className="font-semibold text-gray-900">
                    {wording ? title(day.title, day.dayNumber) : day.title || `Day ${day.dayNumber}`}
                  </h2>
                  <p className="text-xs text-gray-500">
                    {date(day.date)}
                    {day.city ? ` · ${say(day.city)}` : ''}
                    {day.overnightCity && day.overnightCity !== day.city ? ` → ${say(day.overnightCity)}` : ''}
                  </p>
                </div>
              </div>

              <div className="px-5 pb-4 pt-3 sm:pl-[68px]">
                {day.roadLine && (
                  <p className="mb-2 text-xs text-gray-500">{road(day.roadLine)}</p>
                )}
                {day.description && (
                  <p className="text-sm text-gray-700 whitespace-pre-line">{lines(day.description)}</p>
                )}

                {/* Where the night is spent: the hotel or ship by name, which
                    the page could never show before (nothing filled the old
                    hotel_name column). */}
                {(day.overnightProperty || day.overnightCity) && (
                  <p className="mt-3 text-sm text-gray-700">
                    <span className="text-gray-500">{phrase('Overnight:')}</span>{' '}
                    <span className="font-medium">{say((day.overnightProperty || day.overnightCity)!)}</span>
                    {day.overnightProperty && day.overnightCity ? (
                      <span className="text-gray-500">, {say(day.overnightCity)}</span>
                    ) : null}
                  </p>
                )}

                {day.attractions.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {day.attractions.map((a) => (
                      <span key={a} className="text-xs px-2 py-1 rounded-full border border-gray-200 bg-gray-50 text-gray-700">
                        {say(a)}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-3 text-xs text-gray-500">
                  {day.isArrival && <span>✈️ {phrase('Arrival')}</span>}
                  {day.isDeparture && <span>✈️ {phrase('Departure')}</span>}
                  {(day.flightFrom || day.flightTo) && (
                    <span>🛫 {[day.flightFrom, day.flightTo].filter(f => f !== null).map(say).join(' → ')}</span>
                  )}
                  {day.isCruiseDay && <span>🚢 {phrase('Cruise')}</span>}
                  {day.isFreeDay && <span>🌴 {phrase('Free day')}</span>}
                  {day.lunchIncluded && <span>🍽 {phrase('Lunch included')}</span>}
                  {day.dinnerIncluded && <span>🌙 {phrase('Dinner included')}</span>}
                  {day.hotelIncluded && <span>🏨 {day.hotelName || phrase('Hotel included')}</span>}
                </div>
              </div>
            </li>
          ))}
        </ol>

        {/* Live updates — the checkpoint log, newest first */}
        {events.length > 0 && (
          <section className="mt-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-3">{phrase('Live updates')}</h2>
            <ol className="bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100">
              {events.map((e, i) => (
                <li key={i} className="px-4 py-3 flex items-center gap-3">
                  <span className={`shrink-0 w-2 h-2 rounded-full ${i === 0 ? 'animate-pulse' : ''}`} style={{ background: op.brandHex }} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-gray-900">
                      <span className="font-medium">{e.teamMemberName || phrase('Your team')}</span>
                      {' — '}{phrase(EVENT_LABEL[e.kind])}
                    </p>
                  </div>
                  <div className="shrink-0 flex items-center gap-2 text-xs text-gray-500">
                    {e.lat !== null && e.lng !== null && (
                      <a
                        href={`https://www.google.com/maps?q=${e.lat},${e.lng}`}
                        target="_blank" rel="noopener noreferrer"
                        className="underline"
                      >
                        📍 {phrase('map')}
                      </a>
                    )}
                    <span>{fmtTime(e.occurredAt)}</span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Your team — confirmed assignments only; contacts for the people */}
        {team.length > 0 && (
          <section className="mt-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-3">{phrase('Who’s with you')}</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {team.map((m, i) => (
                <li key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex gap-3">
                  {m.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- tenant-uploaded staff photo
                    <img src={m.photoUrl} alt={m.name} className="w-12 h-12 rounded-full object-cover shrink-0" />
                  ) : (
                    <span className="w-12 h-12 rounded-full bg-gray-100 text-xl flex items-center justify-center shrink-0">
                      {TEAM_META[m.type].emoji}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-gray-500">{phrase(TEAM_META[m.type].label)}</p>
                    <p className="font-semibold text-gray-900 truncate">{m.name}</p>
                    {m.type === 'vehicle' && m.driverName && (
                      <p className="text-xs text-gray-600">{phrase('Driver: {name}', { name: m.driverName })}</p>
                    )}
                    <p className="text-xs text-gray-500 mt-0.5">
                      {date(m.startDate)}{m.endDate && m.endDate !== m.startDate ? ` – ${date(m.endDate)}` : ''}
                      {withYouToday(m) && (
                        <span className="ml-2 inline-block px-1.5 py-0.5 rounded text-white text-[10px] font-medium align-middle" style={{ background: op.brandHex }}>
                          {phrase('with you today')}
                        </span>
                      )}
                    </p>
                    {(m.whatsapp || m.phone) && (
                      <p className="mt-2 flex gap-2">
                        {m.whatsapp && waLink(m.whatsapp) && (
                          <a href={waLink(m.whatsapp)!} target="_blank" rel="noopener noreferrer"
                             className="text-xs px-2.5 py-1 rounded-full text-white font-medium" style={{ background: '#25D366' }}>
                            WhatsApp
                          </a>
                        )}
                        {m.phone && (
                          <a href={telLink(m.phone)}
                             className="text-xs px-2.5 py-1 rounded-full border border-gray-300 text-gray-700 font-medium">
                            {phrase('Call')}
                          </a>
                        )}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Price — the client total, the only money on this page */}
        {it.totalPrice !== null && it.totalPrice > 0 && (
          <div className="mt-8 bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">{phrase('Total for {who}', { who: it.party ? party(it.party) : travellers ? phrase(travellers === 1 ? '{n} traveller' : '{n} travellers', { n: travellers }) : phrase('your travellers') })}</p>
              <p className="text-2xl font-bold text-gray-900">
                {it.currency ? money(it.totalPrice, it.currency) : it.totalPrice.toLocaleString(wording ? locale : 'en-US', { maximumFractionDigits: 2 })}
              </p>
            </div>
            {it.code && <span className="text-xs text-gray-400">{phrase('Ref: {code}', { code: it.code })}</span>}
          </div>
        )}

        {/* The trip thread — two-way with the office (mig 291) */}
        <TripChat token={token} brandHex={op.brandHex} operatorName={op.name} initialMessages={messages} words={wording?.words} locale={locale} />

        {/* Report a problem — lands as an urgent task in the operator's app */}
        <ReportProblem endpoint={`/api/share/${token}/report`} brandHex={op.brandHex} w={language === 'en' ? TRIP_WORDS_EN : TRIP_WORDS[language]} errors={wording?.words} />

        <p className="mt-8 text-xs" style={{ opacity: 0.6 }}>
          {phrase('This page always shows the latest version of your itinerary.')}
        </p>
      </div>
      </div>
    </CustomerFrame>
  )
}
