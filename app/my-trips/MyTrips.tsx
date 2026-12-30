// ============================================
// My trips — a traveller's trips with one company (server component)
// ============================================
// docs/plans/TRAVELLER-ACCOUNT.md stage A. Signed out: the code sign-in.
// Signed in: the trip now, coming up, open quotes and past trips. Each trip
// opens through /api/traveller/open, which checks it is theirs again.

import { cookies, headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { adminDb } from '@/lib/supabase-server'
import { loadCustomerLook } from '@/lib/customer-page/load-look'
import CustomerFrame from '@/components/customer-page/CustomerFrame'
import { whatsAppCodeTemplate } from '@/lib/supplier-accounts'
import { travellerCookieName } from '@/lib/traveller-accounts'
import { travellerCompany, travellerFromToken } from '@/lib/traveller-session'
import { loadTravellerTrips, type TravellerBooking, type TravellerQuote } from '@/lib/traveller-trips'
import { LANGUAGE_INFO } from '@/lib/customer-language/languages'
import type { ContractLanguage } from '@/lib/customer-language/contract-words'
import { fill } from '@/lib/customer-language/packs'
import { browserLanguage, signInWords, travellerPageWords } from '@/lib/customer-language/traveller-page-words'
import SignInForm from './SignInForm'
import SignOutButton from './SignOutButton'
import st from './my-trips.module.css'

const formats = (language: ContractLanguage, datesToSet: string) => {
  const locale = LANGUAGE_INFO[language].locale
  const day = (d: string | null) => d
    ? new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    : null
  const span = (a: string | null, b: string | null) => {
    const s = day(a), e = day(b)
    return s && e && s !== e ? `${s} – ${e}` : s ?? datesToSet
  }
  const money = (n: number, currency: string | null) => {
    try { return new Intl.NumberFormat(locale, { style: 'currency', currency: currency || 'EUR', maximumFractionDigits: 2 }).format(n) } catch { return `${n} ${currency ?? ''}`.trim() }
  }
  return { day, span, money }
}

/** The tab's title, in the browser's language. */
export async function myTripsMetadata() {
  const w = travellerPageWords(browserLanguage((await headers()).get('accept-language')))
  return { title: w.myTrips, robots: { index: false, follow: false } }
}

export default async function MyTrips({ companyId }: { companyId: string | null }) {
  const db = adminDb()
  const company = await travellerCompany(db, companyId)
  if (!company) notFound()
  const look = await loadCustomerLook(db, company.id)
  const session = await travellerFromToken(db, company.id, (await cookies()).get(travellerCookieName(company.id))?.value)
  const language = browserLanguage((await headers()).get('accept-language'))
  const w = travellerPageWords(language)
  const { day, span, money } = formats(language, w.datesToSet)
  const title = fill(w.title, { company: look.companyName || company.name })
  const open = (q: string) => `/api/traveller/open?company=${company.id}&${q}`

  if (!session) {
    return (
      <CustomerFrame look={look} words={w} lang={language}>
        <div className={st.wrap}>
          <h1 className={st.title}>{title}</h1>
          <p className={st.intro}>{w.intro}</p>
          <SignInForm company={company.id} whatsApp={!!whatsAppCodeTemplate()} language={language} words={signInWords(language)} />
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
        <span className={st.tripName}>{b.tripName || w.yourTrip}</span>
        <span className={st.dates}>{span(b.startDate, b.endDate)}</span>
      </div>
      <div className={st.meta}>
        {b.bookingNumber ? fill(w.bookingNumber, { number: b.bookingNumber }) : w.booking}
        {b.role === 'traveller' ? w.youTravel : ''}
      </div>
      {b.role === 'lead' && b.phase !== 'past' && b.balanceDue != null && b.balanceDue > 0 && (
        <div className={st.due}>{fill(w.stillToPay, { amount: money(b.balanceDue, b.currency) })}</div>
      )}
    </a>
  )
  const quoteCard = (q: TravellerQuote) => (
    <a key={q.id} className={st.card} href={open(`quote=${q.id}`)}>
      <div className={st.cardTop}>
        <span className={st.tripName}>{q.tripName || w.yourProposal}</span>
        <span className={st.dates}>{span(q.startDate, q.endDate)}</span>
      </div>
      <div className={st.meta}>
        {q.quoteNumber ? fill(w.proposalNumber, { number: q.quoteNumber }) : w.proposal}
        {q.validUntil ? fill(w.validUntil, { date: day(q.validUntil) ?? '' }) : ''}
      </div>
    </a>
  )

  return (
    <CustomerFrame look={look} words={w} lang={language}>
      <div className={st.wrap}>
        <div className={st.who}>
          <span>{fill(w.signedInAs, { who: shownAs })}</span>
          <SignOutButton company={company.id} label={signInWords(language).signOut} />
        </div>
        <h1 className={st.title} style={{ marginTop: 16 }}>{title}</h1>

        {none && (
          <p className={st.empty}>
            {w.none}
          </p>
        )}
        {trips.now.length > 0 && (
          <section className={st.group}><h2 className={st.groupTitle}>{w.now}</h2>{trips.now.map(bookingCard)}</section>
        )}
        {trips.upcoming.length > 0 && (
          <section className={st.group}><h2 className={st.groupTitle}>{w.upcoming}</h2>{trips.upcoming.map(bookingCard)}</section>
        )}
        {trips.quotes.length > 0 && (
          <section className={st.group}><h2 className={st.groupTitle}>{w.proposals}</h2>{trips.quotes.map(quoteCard)}</section>
        )}
        {trips.past.length > 0 && (
          <section className={st.group}><h2 className={st.groupTitle}>{w.past}</h2>{trips.past.map(bookingCard)}</section>
        )}
      </div>
    </CustomerFrame>
  )
}
