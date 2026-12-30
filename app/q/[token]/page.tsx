import type { Metadata } from 'next'
import { PayDeposit } from './PayDeposit'
import { booksOnAccept } from '@/lib/bookings/book-accepted'
import { restAfterDeposit, showPayBox } from '@/lib/quotes/deposit-pay'
import { cache } from 'react'
import { notFound } from 'next/navigation'
import { cookies } from 'next/headers'
import { adminDb, createAuthenticatedClient } from '@/lib/supabase-server'
import { loadQuotePage } from '@/lib/quotes/quote-page-data'
import { waDigits } from '@/lib/customer-page/look'
import CustomerFrame, { customerStyles as s } from '@/components/customer-page/CustomerFrame'
import t from '@/components/customer-page/trip-story.module.css'
import { readTripThread } from '@/lib/trips/trip-thread'
import { pageAllowedHere } from '@/lib/customer-page/host-check'
import { quotePageLanguage } from '@/lib/customer-language/quote-page'
import { mapWords } from '@/lib/customer-language/itinerary-words'
import { actionWords, chatWords, PAGE_WORDS, PAGE_WORDS_EN } from '@/lib/customer-language/page-words'
import { fill } from '@/lib/customer-language/words'
import { isCustomerLanguage } from '@/lib/customer-language/languages'
import QuoteActions from './QuoteActions'
import QuoteChat from './QuoteChat'
import ViewPing from './ViewPing'
import VersionSwitch from './VersionSwitch'
import { versionThreads } from '@/lib/quotes/version-switch'
import VerifyGate from '@/app/portal/[token]/VerifyGate'
import PortalContent from '@/app/portal/[token]/PortalContent'
import { loadBookedTrip, tripPhase, asConfirmation } from '@/lib/trip-page/booked'
import { quoteLinkGone, tripPageClosesAt, type QuoteLinkGoneReason } from '@/lib/trip-page/one-link'
import { loadCustomerLook } from '@/lib/customer-page/load-look'
import type { CustomerLook } from '@/lib/customer-page/look'
import { loadTripTeam } from '@/lib/trip-page/team'
import TripTeam from '@/components/customer-page/TripTeam'
import ItineraryMap from '@/components/ItineraryMap'
import TripDocuments from '@/components/customer-page/TripDocuments'
import { listTripDocuments } from '@/lib/trip-page/documents'
import ReportProblem from '@/components/customer-page/ReportProblem'
import { TripWordsProvider } from '@/components/customer-page/TripWords'
import { isPortalVerified, portalVerifyCookieName } from '@/lib/booking-portal'
import { confirmationLines } from '@/lib/bookings/confirmation-message'

// ============================================
// THE QUOTE WEB PAGE — public, token-gated
// ============================================
// docs/plans/QUOTE-WEB-PAGE-ASSESSMENT.md and TRIP-PAGE.md (stage A). The
// customer's first look at their trip, in the company's own website look
// (lib/customer-page/look.ts) and an editorial layout: opening, at a glance,
// welcome, chapters, day by day with a timeline, the price with Accept, what
// it covers, and a closing with the chat. Every line is made from the trip's
// facts (lib/trip-page/story); the written story comes in stage B.
//
// Security shape (migration 498), as the itinerary share page:
//   * public through the middleware allowlist, but only for a token that
//     resolves to an unrevoked, unexpired link — anything else is a plain 404;
//   * every read is the service role, here on the server; the browser gets
//     no Supabase client;
//   * the quote reaches this page only through toClientQuote(), an allowlist
//     with tests proving no cost, margin or internal note survives it.
// A view is counted by ViewPing after the page loads in a browser, so link
// previews (WhatsApp, Gmail), which run no scripts, never mark it viewed.

export const dynamic = 'force-dynamic'

const load = cache((token: string) => loadQuotePage(adminDb(), token))

/** A link that exists but no longer opens; the middleware answers 410 for it. */
const loadGone = cache(async (token: string) => {
  const gone = await quoteLinkGone(adminDb(), token, new Date()).catch(() => null)
  if (!gone) return null
  const [look, { data: quote }] = await Promise.all([
    loadCustomerLook(adminDb(), gone.link.tenant_id),
    adminDb().from('b2c_quotes').select('quote_number, itineraries ( trip_name )').eq('id', gone.link.quote_id).eq('tenant_id', gone.link.tenant_id).maybeSingle(),
  ])
  const q = quote as { quote_number?: string | null; itineraries?: { trip_name?: string | null } | Array<{ trip_name?: string | null }> | null } | null
  const itin = Array.isArray(q?.itineraries) ? q?.itineraries[0] : q?.itineraries
  return { reason: gone.reason, noPrice: gone.link.hide_price === true, tenantId: gone.link.tenant_id, look, tripName: itin?.trip_name ?? null, quoteNumber: q?.quote_number ?? null }
})

const GONE_TEXT: Record<QuoteLinkGoneReason, { title: string; body: (company: string) => string }> = {
  ended: {
    title: 'This trip page has ended',
    body: c => `Thank you for travelling with ${c}. For anything about this trip, or your next one, just contact us.`,
  },
  expired: {
    title: 'This quote has expired',
    body: c => `Its prices were valid for a limited time. Contact ${c} and we will gladly send you an up-to-date quote.`,
  },
  revoked: {
    title: 'This link is no longer in use',
    body: c => `${c} has sent you a newer link for this trip. Please use the latest one, or contact us and we will send it again.`,
  },
}

function contactHref(look: CustomerLook, subject: string): string | null {
  const wa = waDigits(look.whatsapp ?? look.phone)
  if (wa) return `https://wa.me/${wa}?text=${encodeURIComponent(`Hello ${look.companyName}, about ${subject}: `)}`
  return look.email ? `mailto:${look.email}?subject=${encodeURIComponent(subject)}` : null
}

/** The short page for a link that no longer opens: no trip details, no prices, no chat. */
function GonePage({ look, reason, tripName, contact, noPrice }: { look: CustomerLook; reason: QuoteLinkGoneReason; tripName: string | null; contact: string | null; noPrice?: boolean }) {
  // A link without the price never speaks of prices, even once it is over.
  const text = noPrice && reason === 'expired'
    ? { title: 'This page is no longer available', body: (c: string) => `Contact ${c} and we will gladly send you an up-to-date programme.` }
    : GONE_TEXT[reason]
  return (
    <CustomerFrame look={look} headerCta={contact ? <a className={`${s.button} ${s.buttonSmall}`} href={contact}>Contact us</a> : null}>
      <section className={`${t.section} ${t.price}`}>
        <div className={t.priceInner}>
          {tripName && <p className={s.eyebrow}>{tripName}</p>}
          <h2 className={t.priceTitle}>{text.title}</h2>
          <p className={s.notice} style={{ marginTop: 34 }}>{text.body(look.companyName || 'us')}</p>
        </div>
      </section>
    </CustomerFrame>
  )
}

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params
  const data = await load(token)
  const robots = { index: false, follow: false }
  if (!data) {
    const gone = await loadGone(token)
    if (gone) return { title: `${GONE_TEXT[gone.reason].title}${gone.look.companyName ? ` — ${gone.look.companyName}` : ''}`, robots, referrer: 'no-referrer' }
    return { title: 'Not found', robots }
  }
  // The preview card in the quote's language: its fixed words only (the trip's name stays as written).
  const mw = isCustomerLanguage(data.customerLanguage) ? PAGE_WORDS[data.customerLanguage] : PAGE_WORDS_EN
  const title = `${data.quote.tripName} — ${data.look.companyName || mw.yourQuote}`
  const description = data.look.companyName
    ? fill(mw.metaDescription, { ref: data.quote.quoteNumber, company: data.look.companyName })
    : `${mw.yourQuote} ${data.quote.quoteNumber}.`
  return {
    title,
    description,
    robots,
    referrer: 'no-referrer',
    // The card WhatsApp and email clients draw for the link.
    openGraph: {
      title,
      description,
      siteName: data.look.companyName || undefined,
      type: 'website',
      ...(data.heroImageUrl ? { images: [{ url: data.heroImageUrl }] } : {}),
    },
  }
}

/** A signed-in member of the quote's company is looking (their visit is not
 *  counted, and the page says so). Best-effort: no session, no member. */
async function isCompanyMember(tenantId: string): Promise<boolean> {
  try {
    const db = await createAuthenticatedClient()
    const { data: { user } } = await db.auth.getUser()
    if (!user) return false
    const { data } = await db
      .from('tenant_members')
      .select('user_id')
      .eq('tenant_id', tenantId)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .maybeSingle()
    return !!data
  } catch {
    return false
  }
}

const day = (d: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }, locale = 'en-GB') => {
  if (!d) return null
  const x = new Date(`${d.slice(0, 10)}T12:00:00Z`)
  return Number.isNaN(x.getTime()) ? null : x.toLocaleDateString(locale, { ...opts, timeZone: 'UTC' })
}
const pad = (n: number) => String(n).padStart(2, '0')

/** "17 — 27 August 2026", or the two full dates when the months differ. */
function dateSpan(a: string | null, b: string | null, locale = 'en-GB'): string | null {
  if (!a) return null
  const long = { day: 'numeric', month: 'long', year: 'numeric' } as const
  if (!b || a.slice(0, 10) === b.slice(0, 10)) return day(a, long, locale)
  // "17 — 27 August 2026"; Japanese writes the full date both times.
  const sameMonth = a.slice(0, 7) === b.slice(0, 7) && !locale.startsWith('ja')
  return sameMonth ? `${day(a, { day: 'numeric' }, locale)} — ${day(b, long, locale)}` : `${day(a, long, locale)} — ${day(b, long, locale)}`
}

function validTimeZone(tz: string | null | undefined): string | null {
  if (!tz) return null
  try { new Intl.DateTimeFormat('en-GB', { timeZone: tz }); return tz } catch { return null }
}

export default async function QuotePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { token } = await params
  const { lang } = await searchParams
  const data = await load(token)
  if (!data) {
    // A link that exists but no longer opens: a short page saying why (the
    // middleware has already answered 410 Gone for it).
    const gone = await loadGone(token)
    if (!gone || !(await pageAllowedHere(adminDb(), gone.tenantId))) notFound()
    const subject = gone.quoteNumber ? `quote ${gone.quoteNumber}${gone.tripName ? ` (${gone.tripName})` : ''}` : (gone.tripName ?? 'my trip')
    return <GonePage look={gone.look} reason={gone.reason} tripName={gone.tripName} contact={contactHref(gone.look, subject)} noPrice={gone.noPrice} />
  }
  // On a company's trip address, only its own pages (lib/customer-page/hosts.ts).
  if (!(await pageAllowedHere(adminDb(), data.link.tenant_id))) notFound()

  const { look, quote, state, heroImageUrl, link, deposit } = data
  const staff = await isCompanyMember(link.tenant_id)
  // A link without the price (migration 501), for a partner to show their
  // own customers: the design, the days and the story; no price, Accept,
  // PDF, chat, booking or payments.
  const noPrice = link.hide_price === true
  // Stage C: once the quote is booked, the same link is the trip's page.
  const booked = noPrice ? null : await loadBookedTrip(adminDb(), link.tenant_id, link.quote_id).catch(() => null)
  const phase = booked ? tripPhase(booked.booking.start_date, booked.booking.end_date, new Date()) : null
  const cookieStore = await cookies()
  const verified = !!booked?.portalToken &&
    isPortalVerified(booked.portalToken, cookieStore.get(portalVerifyCookieName(booked.portalToken))?.value)
  // The customer's language (docs/plans/CUSTOMER-LANGUAGE.md): only once every
  // sentence is approved, and English when they chose it here. A booked trip's
  // page too (stage B).

  const L = await quotePageLanguage(adminDb(), data, { booked: !!booked, noPrice, english: lang === 'en' })
  const { w, tw, tx, money, locale, text } = L
  // The deposit after Accept (migration 548): when the rest is paid, and the box.
  const { balance } = data.pay
  const restLine = (rest: number | null, currency: string) => {
    const amount = rest != null && rest > 0 ? ` (${money(rest, currency)})` : ''
    return balance.due === 'on_arrival' ? fill(w.restArrival, { rest: amount })
      : balance.due === 'before_trip' && balance.daysBefore ? fill(w.restBefore, { rest: amount, days: balance.daysBefore })
      : null
  }
  const quoteRest = restLine(restAfterDeposit(quote.totalPrice, deposit?.amount ?? null), quote.currency)
  const depositAmount = deposit?.amount != null ? ` (${money(deposit.amount, quote.currency)})` : ''
  const payWords = {
    title: w.payTitle, button: w.payButton, coming: w.payComing, paidNote: w.payPaidNote,
    text: deposit?.percent != null ? fill(w.payText, { percent: deposit.percent, amount: depositAmount }) : w.payTextPlain,
  }
  // Booked: the box stays until the deposit is paid. Without a link to pay, only
  // for a customer who accepted here: the booking made itself (563), and they
  // are told the link is coming.
  const bookedPay = booked && phase !== 'after' && (data.pay.link || (link.accepted_at && booked.booking.status === 'pending_deposit')) && showPayBox({ accepted: true, booking: booked.booking })
    ? (() => {
        const dep = Number(booked.booking.deposit_amount)
        const cur = booked.booking.currency || quote.currency
        const amount = Number.isFinite(dep) && dep > 0 ? ` (${money(dep, cur)})` : ''
        return {
          ...payWords,
          text: deposit?.percent != null ? fill(w.payText, { percent: deposit.percent, amount }) : w.payTextPlain,
          rest: restLine(restAfterDeposit(Number(booked.booking.total_amount), Number.isFinite(dep) ? dep : null), cur),
        }
      })()
    : null
  // They accepted, and the booking could not make itself: no deposit is asked
  // for a trip that may not go (owner, 2026-12-27).
  const confirming = !booked && state === 'accepted' && !!link.accepted_at && await booksOnAccept(adminDb(), link.tenant_id).catch(() => false)
  const showPrice = state === 'open' || state === 'accepted' || state === 'closed'
  const canAccept = state === 'open' && !noPrice
  const wa = waDigits(look.whatsapp ?? look.phone)
  const askText = `Hello ${look.companyName}, about my quote ${quote.quoteNumber} (${quote.tripName}): `
  const askHref = wa
    ? `https://wa.me/${wa}?text=${encodeURIComponent(askText)}`
    : look.email
      ? `mailto:${look.email}?subject=${encodeURIComponent(`Quote ${quote.quoteNumber}`)}`
      : null
  // Guide, driver and live updates: only behind the door check, like the
  // rest of the booked trip (lib/trip-page/team, shared with /share).
  const tripTeam = booked && verified && data.itineraryId
    ? await Promise.all([
        loadTripTeam(adminDb(), link.tenant_id, data.itineraryId),
        adminDb().from('tenants').select('timezone, operating_country').eq('id', link.tenant_id).maybeSingle(),
      ]).then(([team, { data: org }]) => ({
        ...team,
        operatingCountry: (org as { operating_country?: string | null } | null)?.operating_country ?? null,
        timeZone: validTimeZone((org as { timezone?: string | null } | null)?.timezone) ?? 'UTC',
      })).catch(() => null)
    : null
  // The trip's invoices and receipts, behind the door check too.
  const documents = booked && verified
    ? await listTripDocuments(adminDb(), {
        tenantId: link.tenant_id, itineraryId: data.itineraryId,
        bookingId: booked.booking.id, bookingNumber: booked.booking.booking_number,
      }, { w: L.tw, locale: L.locale }).catch(() => [])
    : null
  const messages = data.itineraryId && !noPrice ? await readTripThread(adminDb(), await versionThreads(adminDb(), link.tenant_id, link.quote_id, data.itineraryId)).catch(() => []) : []

  // The story, from the trip's facts (lib/customer-language/page-text: the
  // same text the sender approves in the customer's language).
  const { cities, glance, chapters, included: includedList, notIncluded, totalDays } = text
  const storyDays = text.days
  // Booked: the trip is settled, and its other versions are history.
  const versions = booked ? [] : data.versions.options
  const thisVersion = versions.find(v => v.current) ?? null
  const dates = dateSpan(quote.startDate, quote.endDate, locale)
  const guests = (n: number) => (n === 1 ? w.oneGuest : fill(w.guests, { n }))
  const party = quote.numTravelers ? `${quote.party ? tx(quote.party) : guests(quote.numTravelers)}${data.language ? ` · ${tx(data.language)}` : ''}` : null

  // Some weeks after the trip (docs/plans/TRIP-PAGE.md §7.5) the link no
  // longer opens, so load() is null and the GonePage above answers. This
  // stays for the moment the link and the booking disagree.
  if (booked?.closed) {
    return <GonePage look={look} reason="ended" tripName={quote.tripName} contact={askHref} />
  }

  return (
    <CustomerFrame
      look={look}
      staffPreview={staff}
      words={w}
      lang={L.language}
      headerCta={phase === 'after' && look.reviewUrl
        ? <a className={`${s.button} ${s.buttonSmall}`} href={look.reviewUrl} target="_blank" rel="noopener noreferrer">{tw.leaveReview}</a>
        : booked
        ? <a className={`${s.button} ${s.buttonSmall}`} href="#your-trip">{tw.yourTrip}</a>
        : canAccept
        ? <a className={`${s.button} ${s.buttonSmall}`} href="#your-price">{w.acceptQuote}</a>
        : askHref ? <a className={`${s.button} ${s.buttonSmall}`} href={askHref}>{w.contactUs}</a> : null}
    >
      {/* A booked trip's visits are the traveller's own business: no "viewed" alerts. */}
      {!staff && !booked && <ViewPing token={token} />}

      {/* Opening */}
      <section className={t.hero}>
        {heroImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- the company's own photo, any host
          <img className={t.heroImage} src={heroImageUrl} alt="" />
        )}
        <div className={t.heroShade} />
        <div className={t.heroInner}>
          <div className={t.heroTop}>
            <span className={t.heroTopBrand}>{look.companyName}</span>
            <span className={t.heroTopRef}>
              {fill(w.programmeRef, { ref: quote.quoteNumber })}
              {L.other && <>{' · '}<a href={L.other.href} hrefLang={L.other.language} style={{ color: 'inherit' }}>{L.other.label}</a></>}
            </span>
          </div>
          <div className={t.heroCenter}>
            <p className={t.ruledEyebrow}>
              {phase === 'after' ? tw.thankYou
                : phase === 'during' ? tw.underWay
                : booked ? tw.yourTrip
                : quote.firstName ? fill(w.preparedForName, { name: quote.firstName }) : w.yourProposal}
            </p>
            <h1 className={t.heroTitle}>{tx(quote.tripName)}</h1>
            {cities.length > 1 && <p className={t.heroCities}>{cities.slice(0, 7).map(tx).join(' · ')}</p>}
            <p className={t.heroLede}>
              {phase === 'after'
                ? tw.ledeAfter
                : booked
                ? tw.ledeBooked
                : noPrice
                ? (totalDays > 1 ? fill(w.ledeDaysNoPrice, { n: totalDays }) : w.ledeDayNoPrice)
                : totalDays > 1
                ? fill(w.ledeDays, { n: totalDays })
                : w.ledeDay}
            </p>
            <p className={t.heroSign}>{fill(w.plannedBy, { company: look.companyName || w.ourTeam })}</p>
          </div>
          <div className={t.heroFacts}>
            <div className={t.heroFact}>{w.dates}<strong>{dates ?? w.toBeConfirmed}</strong></div>
            <div className={t.heroFact}>{w.preparedFor}<strong>{quote.firstName ?? w.you}</strong></div>
            <div className={t.heroFact}>{w.party}<strong>{party ?? '—'}</strong></div>
          </div>
        </div>
      </section>

      {/* After the trip (stage E): a thank-you, and the company's review page
          when it has one (Settings → Customer pages → Review link). */}
      {phase === 'after' && booked && (
        <section id="thank-you" className={`${t.section} ${t.price}`}>
          <div className={t.priceInner}>
            <p className={s.eyebrow}>{tw.afterYourTrip}</p>
            <h2 className={t.priceTitle}>{tw.thankYou}</h2>
            <p className={s.notice} style={{ marginTop: 34 }}>
              {fill(quote.firstName ? tw.hopeName : tw.hope, { name: quote.firstName ?? '', trip: tx(quote.tripName) })}
              {' '}{look.reviewUrl ? tw.askReview : tw.askWrite}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 24 }}>
              {look.reviewUrl && (
                <a className={s.button} href={look.reviewUrl} target="_blank" rel="noopener noreferrer">{tw.leaveReview}</a>
              )}
              {askHref && <a className={look.reviewUrl ? s.buttonGhost : s.button} href={askHref}>{tw.writeToUs}</a>}
            </div>
            {(() => {
              const closes = tripPageClosesAt(booked.booking.start_date, booked.booking.end_date)
              return closes ? <p className={`${s.small} ${s.muted}`} style={{ marginTop: 18 }}>{fill(tw.openUntil, { date: day(closes.toISOString(), undefined, locale) ?? '' })}</p> : null
            })()}
          </div>
        </section>
      )}

      {/* The same trip's other versions (docs/plans/QUOTE-VERSIONS.md, stage 3) */}
      {versions.length > 0 && (
        <section id="versions" className={`${t.sectionTight} ${t.versions}`}>
          <div className={t.wrap}>
            <p className={s.eyebrow}>{thisVersion ? w.yourChoices : w.stillOpen}</p>
            <h2 className={t.versionsTitle}>{thisVersion ? fill(w.versionsTitle, { n: versions.length }) : w.otherVersions}</h2>
            <p className={t.versionsText}>{thisVersion ? w.versionsTextAccept : w.versionsText}</p>
            <VersionSwitch options={versions} anchor="versions" w={w} tx={tx} money={money} />
          </div>
        </section>
      )}

      {/* At a glance, welcome, chapters */}
      <section className={t.section}>
        <div className={t.wrap}>
          <div className={t.head}>
            <p className={s.eyebrow}>{w.atAGlance}</p>
            <h2 className={t.headTitle}>{w.overview}</h2>
          </div>
          {glance.length > 0 && (
            <div className={t.glance}>
              {glance.map(g => (
                <div key={g.label} className={t.glanceCell}>
                  <div className={t.glanceLabel}>{tx(g.label)}</div>
                  <div className={t.glanceValue}>{tx(g.value)}</div>
                  {g.note && <div className={t.glanceNote}>{tx(g.note)}</div>}
                </div>
              ))}
            </div>
          )}
          {text.welcome && (
            <div className={t.welcome}>
              <h2 className={t.welcomeTitle}>{text.welcome.heading ? tx(text.welcome.heading) : (totalDays > 1 ? w.yourJourneyDot : w.yourDayDot)}</h2>
              <div>
                {text.welcome.paragraphs.map((p, i) => (
                  <p key={i} className={i === 0 ? t.welcomeText : t.welcomeMore}>{tx(p)}</p>
                ))}
              </div>
            </div>
          )}
          {chapters.length > 0 && (
            <div className={t.chapters}>
              {chapters.map(c => (
                <div key={c.numeral} className={t.chapter}>
                  <div className={t.chapterNum}>{c.numeral}</div>
                  <h3 className={t.chapterTitle}>{tx(c.title)}</h3>
                  {c.summary && <p className={t.chapterText}>{tx(c.summary)}</p>}
                  <div className={t.chapterDays}>{c.firstDay === c.lastDay ? fill(w.day, { n: c.firstDay }) : fill(w.days, { a: c.firstDay, b: c.lastDay })}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Day by day */}
      {storyDays.length > 0 && (
        <section className={t.sectionTight}>
          <div className={t.wrap}>
            <div className={t.head}>
              <p className={s.eyebrow}>{w.dayByDay}</p>
              <h2 className={t.headTitle}>{w.yourJourney}</h2>
            </div>
            {data.map && (
              <div style={{ marginBottom: 48 }}>
                <ItineraryMap defaultExpanded forClient title={w.yourRoute} color={look.palette.primary}
                  days={data.map.days} cities={data.map.cities} pins={data.map.pins} words={mapWords(L.language, data.map, tx)} />
              </div>
            )}
            {storyDays.map(st => {
              return (
                <article key={st.dayNumber} className={t.day}>
                  <header className={t.dayHead}>
                    <div className={t.dayNumber}>{pad(st.dayNumber)}</div>
                    <div>
                      {st.date && <div className={t.dayDate}>{day(st.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, locale)?.replace(/,/g, ' ·')}</div>}
                      <h3 className={t.dayTitle}>{tx(st.title)}</h3>
                      {st.subtitle && <p className={t.daySubtitle}>{tx(st.subtitle)}</p>}
                      {st.facts.length > 0 && <div className={t.dayFacts}>{st.facts.map(tx).join(' · ')}</div>}
                    </div>
                  </header>
                  {st.photos.length > 0 && (
                    <div className={t.dayPhotos}>
                      {st.photos.map(ph => (
                        <figure key={ph.url} className={t.dayPhoto}>
                          {/* eslint-disable-next-line @next/next/no-img-element -- the company's own photo of the site */}
                          <img src={ph.url} alt={tx(ph.name)} loading="lazy" />
                          <figcaption>{tx(ph.name)}</figcaption>
                        </figure>
                      ))}
                    </div>
                  )}
                  {st.paragraphs.map((p, j) => <p key={j} className={t.dayText}>{tx(p)}</p>)}
                  {st.timeline.length > 0 && (
                    <ol className={t.timeline}>
                      {st.timeline.map((stop, j) => (
                        <li key={j} className={t.stop}>
                          <div className={t.stopLabel}>{tx(stop.label)}</div>
                          <div className={t.stopRail}><span className={`${t.stopDot} ${stop.label ? '' : t.stopDotQuiet}`} /></div>
                          <div className={t.stopBody}>
                            <p className={t.stopHeading}>{tx(stop.heading)}</p>
                            {stop.text && <p className={t.stopText}>{tx(stop.text)}</p>}
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </article>
              )
            })}
          </div>
        </section>
      )}

      {/* Your trip (booked): payments, then travellers behind the door check */}
      {booked && (
        <section id="your-trip" className={`${t.section} ${t.price}`}>
          <div className={t.priceInner}>
            <p className={s.eyebrow}>{tw.yourTrip}</p>
            <h2 className={t.priceTitle}>{tw.bookingTitle}</h2>
            {bookedPay && <PayDeposit link={data.pay.link} {...bookedPay} />}
            {!booked.portalToken ? (
              <p className={s.notice} style={{ marginTop: 34 }}>
                {tw.noLongerShown}
              </p>
            ) : verified ? (
              <>
                <div className={t.tripLines}>
                  {confirmationLines(asConfirmation(booked.booking, quote), { labels: tw, locale, money: (c, v) => money(v, c) }).map(l => (
                    <div key={l.label} className={t.tripLine}>
                      <span className={t.tripLineLabel}>{l.label}</span>
                      <span className={t.tripLineValue}>
                        {l.label === tw.trip ? tx(l.value)
                          // "2 adults" is English text: in another language, the count in its words.
                          : l.label === tw.travellers && L.language !== 'en' && booked.booking.num_travelers
                          ? (Number(booked.booking.num_travelers) === 1 ? w.oneTraveller : fill(w.travellers, { n: Number(booked.booking.num_travelers) }))
                          : l.value}
                      </span>
                    </div>
                  ))}
                </div>
                {tripTeam && <TripTeam {...tripTeam} w={tw} locale={locale} />}
                {documents && <TripDocuments token={token} docs={documents} w={tw} />}
                <div className={t.tripPanel}>
                  <TripWordsProvider words={tw}>
                    <PortalContent token={booked.portalToken} scope="booking" />
                  </TripWordsProvider>
                </div>
                <div className={t.report}>
                  <ReportProblem endpoint={`/api/q/${token}/report`} brandHex={look.palette.primary} w={tw} />
                </div>
              </>
            ) : (
              <div className={t.tripGate}>
                <h3 className={t.tripGateTitle}>{tw.confirmItsYou}</h3>
                <p className={t.tripGateText}>{tw.gateText}</p>
                <TripWordsProvider words={tw}>
                  <VerifyGate token={booked.portalToken} />
                </TripWordsProvider>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Price */}
      {!booked && !noPrice && <section id="your-price" className={`${t.section} ${t.price}`}>
        <div className={t.priceInner}>
          <p className={s.eyebrow}>{w.yourPrice}</p>
          <h2 className={t.priceTitle}>{w.priceTitle}</h2>
          {thisVersion && <VersionSwitch options={versions} anchor="your-price" w={w} tx={tx} money={money} />}
          {showPrice && (
            <>
              {quote.sale && (
                <div className={t.priceSub}>
                  {(() => {
                    // The regular price struck through, wherever the language puts it.
                    const [before, after] = fill(w.saleOff, { name: tx(quote.sale.name), discount: money(quote.sale.discount, quote.currency) }).split('{regular}')
                    return <>{before}<s>{money(quote.sale.regularTotal, quote.currency)}</s>{after}</>
                  })()}
                </div>
              )}
              <div className={t.priceFigure}>{money(quote.totalPrice, quote.currency)}</div>
              <div className={t.priceSub}>
                {fill(w.totalFor, { party: quote.party ? tx(quote.party) : quote.numTravelers === 1 ? w.oneTraveller : fill(w.travellers, { n: quote.numTravelers ?? '' }) })}
                {quote.pricePerPerson && !quote.priceRows ? ` · ${fill(w.perPerson, { price: money(quote.pricePerPerson, quote.currency) })}` : ''}
              </div>
              {quote.priceRows && (
                <dl className={t.priceRows}>
                  {quote.priceRows.map(row => (
                    <div key={`${row.label}-${row.price}`}><dt>{tx(row.label)}</dt><dd>{row.price === 0 ? w.free : money(row.price, quote.currency)}</dd></div>
                  ))}
                </dl>
              )}
              {quote.validUntil && state === 'open' && <div className={t.priceValid}>{fill(quote.sale ? w.saleUntil : w.validUntil, { date: day(quote.validUntil, undefined, locale) ?? '' })}</div>}
              {deposit && (state === 'open' || state === 'accepted') && (
                <div className={t.priceValid}>
                  {deposit.percent != null
                    ? quoteRest
                      // When the rest is paid is set (548): the deposit, then the rest with its amount.
                      ? `${fill(w.depositShort, { percent: deposit.percent, amount: depositAmount })} ${quoteRest}`
                      : fill(w.depositPercent, { percent: deposit.percent, amount: depositAmount })
                    : w.depositAgreed}
                </div>
              )}
            </>
          )}
          <div className={t.priceBox}>
            {state === 'expired' && <p className={s.notice}>{data.otherChosen ? w.otherChosen : w.expired}
              {data.otherChosen && data.versions.acceptedToken && <>{' '}<a href={`/q/${data.versions.acceptedToken}`}>{w.openAccepted}</a>.</>}</p>}
            {state === 'updated' && <p className={s.notice}>{w.updated}</p>}
            {state === 'unpriced' && <p className={s.notice}>{w.confirmingPrice}</p>}
            {state === 'declined' && <p className={s.notice}>{w.declined}</p>}
            {state === 'accepted' && (
              <p className={s.notice}>
                {fill(link.accepted_name ? w.acceptedName : w.accepted, { name: link.accepted_name ?? '', date: day(link.accepted_at, undefined, locale) ?? '' })}
              </p>
            )}
            {/* Accepted: the deposit to pay, at once (owner's rule, 2026-12-19). */}
            {state === 'accepted' && (confirming
              ? <p className={s.notice}>{w.confirmingBooking}</p>
              : <PayDeposit link={data.pay.link} {...payWords} rest={quoteRest} />
            )}
            {state === 'closed' && <p className={s.notice}>{w.closed}</p>}
            <QuoteActions
              key={token}
              token={token}
              version={thisVersion ? `${tx(thisVersion.label)}: ${money(thisVersion.total, thisVersion.currency)}` : null}
              canAccept={canAccept && !staff}
              staff={staff}
              firstName={quote.firstName}
              askHref={askHref}
              pdfHref={showPrice ? `/api/q/${token}/pdf` : null}
              w={actionWords(w)}
            />
          </div>
        </div>
      </section>}

      {/* What the price covers */}
      {includedList.length > 0 && (
        <section className={t.section}>
          <div className={t.wrap}>
            <div className={t.head}>
              <p className={s.eyebrow}>{noPrice ? w.yourTrip : w.inThePrice}</p>
              <h2 className={t.headTitle}>{w.whatIncluded}</h2>
            </div>
            <div className={t.cover}>
              {includedList.map(c => (
                <div key={c.heading} className={t.coverItem}>
                  <span className={`${t.coverMark} ${t.coverMarkYes}`} aria-hidden>✓</span>
                  <div>
                    <p className={t.coverHeading}>{tx(c.heading)}</p>
                    {c.text && <p className={t.coverText}>{tx(c.text)}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      <section className={t.sectionTight}>
        <div className={t.wrap}>
          <div className={t.head}>
            <p className={s.eyebrow}>{w.pleaseNote}</p>
            <h2 className={t.headTitle}>{w.whatNotIncluded}</h2>
          </div>
          <div className={t.cover}>
            {notIncluded.map(c => (
              <div key={c.heading} className={t.coverItem}>
                <span className={t.coverMark} aria-hidden>×</span>
                <div>
                  <p className={t.coverHeading}>{tx(c.heading)}</p>
                  {c.text && <p className={t.coverText}>{tx(c.text)}</p>}
                </div>
              </div>
            ))}
          </div>
          {text.clientNotes && (
            <div style={{ marginTop: 48 }}>
              <p className={s.eyebrow}>{w.noteForYou}</p>
              <p style={{ whiteSpace: 'pre-line', margin: 0 }}>{tx(text.clientNotes)}</p>
            </div>
          )}
        </div>
      </section>

      {/* Closing and chat */}
      <section className={`${t.section} ${t.closing}`} style={{ background: 'var(--cp-band)' }}>
        <div className={t.wrap}>
          <div className={t.ornament} aria-hidden>✦</div>
          <h2 className={t.closingTitle}>{w.closingTitle}</h2>
          <p className={t.closingText}>
            {fill(noPrice ? w.closingNoChat : w.closingChat, { channel: wa ? 'WhatsApp' : w.email })}
          </p>
          <p className={t.closingNote}>{w.closingNote}</p>
          {data.itineraryId && !noPrice && (
            <QuoteChat key={token} token={token} companyName={look.companyName} initialMessages={messages} disabled={staff} w={chatWords(w)} locale={locale} />
          )}
          <div className={t.closingName}>{look.companyName}</div>
        </div>
      </section>
    </CustomerFrame>
  )
}
