// ============================================
// My trips — a traveller's trips with one company (server component)
// ============================================
// docs/plans/TRAVELLER-ACCOUNT.md stage A. Signed out: the code sign-in.
// Signed in: the trip now, coming up, open quotes and past trips. Each trip
// opens through /api/traveller/open, which checks it is theirs again.

import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { adminDb } from '@/lib/supabase-server'
import { loadCustomerLook } from '@/lib/customer-page/load-look'
import CustomerFrame from '@/components/customer-page/CustomerFrame'
import { whatsAppCodeTemplate } from '@/lib/supplier-accounts'
import { travellerCookieName } from '@/lib/traveller-accounts'
import { travellerCompany, travellerFromToken } from '@/lib/traveller-session'
import { loadTravellerTrips, type TravellerBooking, type TravellerQuote } from '@/lib/traveller-trips'
import SignInForm from './SignInForm'
import SignOutButton from './SignOutButton'
import st from './my-trips.module.css'

const day = (d: string | null) => d
  ? new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  : null
const span = (a: string | null, b: string | null) => {
  const s = day(a), e = day(b)
  return s && e && s !== e ? `${s} – ${e}` : s ?? 'Dates to be set'
}
const money = (n: number, currency: string | null) => {
  try { return new Intl.NumberFormat('en-GB', { style: 'currency', currency: currency || 'EUR', maximumFractionDigits: 2 }).format(n) } catch { return `${n} ${currency ?? ''}`.trim() }
}

export default async function MyTrips({ companyId }: { companyId: string | null }) {
  const db = adminDb()
  const company = await travellerCompany(db, companyId)
  if (!company) notFound()
  const look = await loadCustomerLook(db, company.id)
  const session = await travellerFromToken(db, company.id, (await cookies()).get(travellerCookieName(company.id))?.value)
  const open = (q: string) => `/api/traveller/open?company=${company.id}&${q}`

  if (!session) {
    return (
      <CustomerFrame look={look}>
        <div className={st.wrap}>
          <h1 className={st.title}>Your trips with {look.companyName || company.name}</h1>
          <p className={st.intro}>See your coming trip, your quotes and your past journeys in one place.</p>
          <SignInForm company={company.id} whatsApp={!!whatsAppCodeTemplate()} />
        </div>
      </CustomerFrame>
    )
  }

  const trips = await loadTravellerTrips(db, company.id, session.identity)
  const none = !trips.now.length && !trips.upcoming.length && !trips.past.length && !trips.quotes.length
  const shownAs = session.identity.kind === 'phone' ? `+${session.identity.value}` : session.identity.value

  const bookingCard = (b: TravellerBooking) => (
    <a key={b.id} className={st.card} href={open(`booking=${b.id}`)}>
      <div className={st.cardTop}>
        <span className={st.tripName}>{b.tripName || 'Your trip'}</span>
        <span className={st.dates}>{span(b.startDate, b.endDate)}</span>
      </div>
      <div className={st.meta}>
        {b.bookingNumber ? `Booking ${b.bookingNumber}` : 'Booking'}
        {b.role === 'traveller' ? ' · you are travelling on this trip' : ''}
      </div>
      {b.role === 'lead' && b.phase !== 'past' && b.balanceDue != null && b.balanceDue > 0 && (
        <div className={st.due}>Still to pay: {money(b.balanceDue, b.currency)}</div>
      )}
    </a>
  )
  const quoteCard = (q: TravellerQuote) => (
    <a key={q.id} className={st.card} href={open(`quote=${q.id}`)}>
      <div className={st.cardTop}>
        <span className={st.tripName}>{q.tripName || 'Your proposal'}</span>
        <span className={st.dates}>{span(q.startDate, q.endDate)}</span>
      </div>
      <div className={st.meta}>
        {q.quoteNumber ? `Proposal ${q.quoteNumber}` : 'Proposal'}
        {q.validUntil ? ` · valid until ${day(q.validUntil)}` : ''}
      </div>
    </a>
  )

  return (
    <CustomerFrame look={look}>
      <div className={st.wrap}>
        <div className={st.who}>
          <span>Signed in as {shownAs}</span>
          <SignOutButton company={company.id} />
        </div>
        <h1 className={st.title} style={{ marginTop: 16 }}>Your trips with {look.companyName || company.name}</h1>

        {none && (
          <p className={st.empty}>
            We have no trips under this address yet. If you booked with another email or number, sign out and use that one, or contact us.
          </p>
        )}
        {trips.now.length > 0 && (
          <section className={st.group}><h2 className={st.groupTitle}>On your trip now</h2>{trips.now.map(bookingCard)}</section>
        )}
        {trips.upcoming.length > 0 && (
          <section className={st.group}><h2 className={st.groupTitle}>Coming up</h2>{trips.upcoming.map(bookingCard)}</section>
        )}
        {trips.quotes.length > 0 && (
          <section className={st.group}><h2 className={st.groupTitle}>Proposals for you</h2>{trips.quotes.map(quoteCard)}</section>
        )}
        {trips.past.length > 0 && (
          <section className={st.group}><h2 className={st.groupTitle}>Past trips</h2>{trips.past.map(bookingCard)}</section>
        )}
      </div>
    </CustomerFrame>
  )
}
