// ============================================
// CUSTOMER PORTAL — /portal/[token]  (C1a)
// ============================================
// Server component. The token resolves a booking_portal_links row via the
// service role (middleware opens the path; THIS page is the gatekeeper):
// unusable tokens render a uniform not-found, an unverified visitor gets
// only the confirmation gate, and the booking renders exclusively behind
// the verified cookie.

import { bookingPartyText } from '@/lib/quotes/quote-travellers'
import { contractLanguage, contractPartyText } from '@/lib/customer-language/contract-words'
import { documentLanguage } from '@/lib/customer-language/document-language-server'
import { fill } from '@/lib/customer-language/packs'
import { travellerPageWords } from '@/lib/customer-language/traveller-page-words'
import { TRIP_WORDS } from '@/lib/customer-language/trip-words'
import { TripWordsProvider } from '@/components/customer-page/TripWords'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { openTripLinkForItinerary, openTripLinkToken } from '@/lib/trip-page/one-link'
import { createAdminClient } from '@/lib/supabase-server'
import { pageAllowedHere } from '@/lib/customer-page/host-check'
import {
  isValidPortalToken,
  isPortalVerified,
  portalLinkState,
  portalVerifyCookieName,
} from '@/lib/booking-portal'
import VerifyGate from './VerifyGate'
import PortalContent from './PortalContent'

export const dynamic = 'force-dynamic'
// Private link: never in a search engine (lib/seo/token-links.js sends the header too).
export const metadata = { robots: { index: false, follow: false } }

function NotFound() {
  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="text-center">
        <h1 className="text-lg font-semibold text-gray-800">This link is not available</h1>
        <p className="mt-2 text-sm text-gray-500">
          The link may have expired or been replaced. Please contact your travel agency.
        </p>
      </div>
    </main>
  )
}

export default async function PortalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!isValidPortalToken(token)) return <NotFound />

  const supabase = createAdminClient()
  const { data: link } = await supabase
    .from('booking_portal_links')
    .select('id, tenant_id, booking_id, passenger_id, revoked_at, expires_at, form_locked')
    .eq('token', token)
    .maybeSingle()
  if (!link || !portalLinkState(link).usable) return <NotFound />
  // On a company's trip address, only its own pages (lib/customer-page/hosts.ts).
  if (!(await pageAllowedHere(supabase as never, link.tenant_id))) return <NotFound />

  const { data: booking } = await supabase
    .from('bookings')
    .select('id, booking_number, trip_name, start_date, end_date, total_days, num_travelers, status, tenant_id, client_id, quote_id, itinerary_id, itineraries ( num_adults, num_children, child_ages )')
    .eq('id', link.booking_id)
    .maybeSingle()
  if (!booking || booking.tenant_id !== link.tenant_id) return <NotFound />

  // One link (docs/plans/TRIP-PAGE.md stage C): the whole-booking link of a
  // booking made from a client quote opens the trip's page, where the same
  // forms sit behind the same door check. A traveller's own private link
  // (passenger_id) stays here: it shows that traveller's form only.
  // A booking made straight from the itinerary has no quote: the trip page of
  // a quote made from the same itinerary, when one opens.
  const quoteId = (booking as { quote_id?: string | null }).quote_id
  const itineraryId = (booking as { itinerary_id?: string | null }).itinerary_id
  if (!link.passenger_id && (quoteId || itineraryId)) {
    const tripToken = await (quoteId
      ? openTripLinkToken(supabase as never, link.tenant_id, quoteId, new Date())
      : openTripLinkForItinerary(supabase as never, link.tenant_id, itineraryId as string, new Date())
    ).catch(() => null)
    if (tripToken) redirect(`/q/${tripToken}#your-trip`)
  }

  const { data: tenant } = await supabase
    .from('tenants')
    .select('company_name, logo_url')
    .eq('id', link.tenant_id)
    .maybeSingle()

  const language = contractLanguage(await documentLanguage(supabase as never, link.tenant_id, {
    clientId: (booking as { client_id?: string | null }).client_id, itineraryId,
  }))
  const w = travellerPageWords(language)
  const n = booking.num_travelers
  const party = n && bookingPartyText(n, booking.itineraries) ? contractPartyText(booking.itineraries, language) : null

  const cookieStore = await cookies()
  const verified = isPortalVerified(token, cookieStore.get(portalVerifyCookieName(token))?.value)

  return (
    <main className="min-h-screen bg-gray-50" lang={language}>
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          {tenant?.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={tenant.logo_url} alt="" className="h-8 w-auto" />
          ) : null}
          <div>
            <p className="text-sm font-semibold text-gray-900">{tenant?.company_name ?? w.yourTrip}</p>
            <p className="text-xs text-gray-500">{w.portalName}</p>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6">
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-4">
          <h1 className="text-base font-semibold text-gray-900">{booking.trip_name ?? w.yourTrip}</h1>
          {/* Only once verified. The booking number is one of the answers the
              gate accepts on a whole-booking link, and it was printed right
              here above the gate: anyone holding a forwarded link could read
              it, type it in, and open every traveller's passport scans. */}
          {verified && (
            <p className="mt-1 text-sm text-gray-500">
              {booking.booking_number}
              {booking.start_date && ` · ${booking.start_date}`}
              {booking.end_date && ` → ${booking.end_date}`}
              {n ? ` · ${party ?? fill(n === 1 ? w.travellerOne : w.travellerMany, { n })}` : ''}
            </p>
          )}
        </div>

        <TripWordsProvider words={TRIP_WORDS[language]}>
        {verified ? (
          <PortalContent token={token} scope={link.passenger_id ? 'traveller' : 'booking'} />
        ) : (
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-gray-900 mb-1">{w.confirmTitle}</h2>
            <p className="text-xs text-gray-500 mb-4">
              {link.passenger_id
                ? w.confirmTraveller
                : w.confirmBooking}
            </p>
            <VerifyGate token={token} requireDob={!!link.passenger_id} />
          </div>
        )}
        </TripWordsProvider>
      </div>
    </main>
  )
}
