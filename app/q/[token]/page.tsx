import type { Metadata } from 'next'
import { cache } from 'react'
import { notFound } from 'next/navigation'
import { cookies } from 'next/headers'
import { adminDb, createAuthenticatedClient } from '@/lib/supabase-server'
import { formatMoney } from '@/lib/currency-totals'
import { loadQuotePage } from '@/lib/quotes/quote-page-data'
import { waDigits } from '@/lib/customer-page/look'
import CustomerFrame, { customerStyles as s } from '@/components/customer-page/CustomerFrame'
import t from '@/components/customer-page/trip-story.module.css'
import { readTripThread } from '@/lib/trips/trip-thread'
import { pageAllowedHere } from '@/lib/customer-page/host-check'
import { tripFacts, tripWriting } from '@/lib/trip-page/writing'
import {
  atAGlance, coverIncluded, coverNotIncluded, dayStory, nightsCount, tripChapters, tripCities, welcomeText,
  type StoryDay,
} from '@/lib/trip-page/story'
import { ownHotelsNote } from '@/lib/quotes/own-hotels'
import QuoteActions from './QuoteActions'
import QuoteChat from './QuoteChat'
import ViewPing from './ViewPing'
import VersionSwitch from './VersionSwitch'
import { versionThreads } from '@/lib/quotes/version-switch'
import VerifyGate from '@/app/portal/[token]/VerifyGate'
import PortalContent from '@/app/portal/[token]/PortalContent'
import { rowPrice } from '@/lib/quotes/quote-travellers'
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
  const title = `${data.quote.tripName} — ${data.look.companyName || 'Your quote'}`
  const description = `Your quote ${data.quote.quoteNumber}${data.look.companyName ? ` from ${data.look.companyName}` : ''}.`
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

const day = (d: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) => {
  if (!d) return null
  const x = new Date(`${d.slice(0, 10)}T12:00:00Z`)
  return Number.isNaN(x.getTime()) ? null : x.toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' })
}
const pad = (n: number) => String(n).padStart(2, '0')

/** "17 — 27 August 2026", or the two full dates when the months differ. */
function dateSpan(a: string | null, b: string | null): string | null {
  if (!a) return null
  if (!b || a.slice(0, 10) === b.slice(0, 10)) return day(a)
  const sameMonth = a.slice(0, 7) === b.slice(0, 7)
  return sameMonth ? `${day(a, { day: 'numeric' })} — ${day(b)}` : `${day(a)} — ${day(b)}`
}

function validTimeZone(tz: string | null | undefined): string | null {
  if (!tz) return null
  try { new Intl.DateTimeFormat('en-GB', { timeZone: tz }); return tz } catch { return null }
}

export default async function QuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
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

  const { look, quote, state, days, heroImageUrl, link, services, deposit } = data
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
      }).catch(() => [])
    : null
  const messages = data.itineraryId && !noPrice ? await readTripThread(adminDb(), await versionThreads(adminDb(), link.tenant_id, link.quote_id, data.itineraryId)).catch(() => []) : []

  // The story, from the trip's facts.
  const storyDays: StoryDay[] = [...days].sort((a, b) => a.dayNumber - b.dayNumber)
  const cities = tripCities(storyDays)
  const nights = nightsCount(storyDays)
  const chapters = tripChapters(storyDays, services)
  const welcome = welcomeText({ firstName: quote.firstName, travellers: quote.numTravelers, totalDays: quote.totalDays ?? storyDays.length, cities, booked: !!booked, noPrice })
  const glance = atAGlance({ totalDays: quote.totalDays ?? (storyDays.length || null), travellers: quote.numTravelers, language: data.language, tier: quote.tier, nights })
  // The approved written story, only the parts still true to the trip today.
  const writing = tripWriting(data.writing, tripFacts(storyDays, services))
  const included = coverIncluded(storyDays, services, data.inclusions, data.ownHotels.map(n => n.day), data.guideNote, data.nightsNote)
  const includedList = included.length ? included : quote.included.map(heading => ({ heading, text: null }))
  const notIncluded = coverNotIncluded(data.exclusions, ownHotelsNote(data.ownHotels), data.leftOut)
  // Booked: the trip is settled, and its other versions are history.
  const versions = booked ? [] : data.versions.options
  const thisVersion = versions.find(v => v.current) ?? null
  const dates = dateSpan(quote.startDate, quote.endDate)
  const totalDays = quote.totalDays ?? storyDays.length
  const party = quote.numTravelers ? `${quote.party ?? `${quote.numTravelers} ${quote.numTravelers === 1 ? 'guest' : 'guests'}`}${data.language ? ` · ${data.language}` : ''}` : null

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
      headerCta={phase === 'after' && look.reviewUrl
        ? <a className={`${s.button} ${s.buttonSmall}`} href={look.reviewUrl} target="_blank" rel="noopener noreferrer">Leave a review</a>
        : booked
        ? <a className={`${s.button} ${s.buttonSmall}`} href="#your-trip">Your trip</a>
        : canAccept
        ? <a className={`${s.button} ${s.buttonSmall}`} href="#your-price">Accept this quote</a>
        : askHref ? <a className={`${s.button} ${s.buttonSmall}`} href={askHref}>Contact us</a> : null}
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
            <span className={t.heroTopRef}>Private travel programme · Ref. {quote.quoteNumber}</span>
          </div>
          <div className={t.heroCenter}>
            <p className={t.ruledEyebrow}>
              {phase === 'after' ? 'Thank you for travelling with us'
                : phase === 'during' ? 'Your trip is under way'
                : booked ? 'Your trip'
                : quote.firstName ? `Prepared for ${quote.firstName}` : 'Your proposal'}
            </p>
            <h1 className={t.heroTitle}>{quote.tripName}</h1>
            {cities.length > 1 && <p className={t.heroCities}>{cities.slice(0, 7).join(' · ')}</p>}
            <p className={t.heroLede}>
              {phase === 'after'
                ? 'Every day of your trip, as you travelled it, stays here for a few more weeks.'
                : booked
                ? 'Every day of your trip below, always up to date, then your payments and your travellers\' details.'
                : noPrice
                ? (totalDays > 1 ? `${totalDays} days, planned around you: every day below, and everything the trip includes.` : 'Your day, planned around you: the plan below, and everything it includes.')
                : totalDays > 1
                ? `${totalDays} days, planned around you: every day below, then the price and everything it covers.`
                : 'Your day, planned around you: the plan below, then the price and everything it covers.'}
            </p>
            <p className={t.heroSign}>Planned with care by {look.companyName || 'our team'}</p>
          </div>
          <div className={t.heroFacts}>
            <div className={t.heroFact}>Dates<strong>{dates ?? 'To be confirmed'}</strong></div>
            <div className={t.heroFact}>Prepared for<strong>{quote.firstName ?? 'You'}</strong></div>
            <div className={t.heroFact}>Party<strong>{party ?? '—'}</strong></div>
          </div>
        </div>
      </section>

      {/* After the trip (stage E): a thank-you, and the company's review page
          when it has one (Settings → Customer pages → Review link). */}
      {phase === 'after' && booked && (
        <section id="thank-you" className={`${t.section} ${t.price}`}>
          <div className={t.priceInner}>
            <p className={s.eyebrow}>After your trip</p>
            <h2 className={t.priceTitle}>Thank you for travelling with us</h2>
            <p className={s.notice} style={{ marginTop: 34 }}>
              {quote.firstName ? `${quote.firstName}, we` : 'We'} hope {quote.tripName ? `${quote.tripName} gave` : 'your trip gave'} you memories to keep.
              {look.reviewUrl
                ? ' If you have a moment, a few words about your trip help other travellers find us, and tell our team what they did well.'
                : ' We would love to hear how it went: just write to us.'}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 24 }}>
              {look.reviewUrl && (
                <a className={s.button} href={look.reviewUrl} target="_blank" rel="noopener noreferrer">Leave a review</a>
              )}
              {askHref && <a className={look.reviewUrl ? s.buttonGhost : s.button} href={askHref}>Write to us</a>}
            </div>
            {(() => {
              const closes = tripPageClosesAt(booked.booking.start_date, booked.booking.end_date)
              return closes ? <p className={`${s.small} ${s.muted}`} style={{ marginTop: 18 }}>This page stays open until {day(closes.toISOString())}.</p> : null
            })()}
          </div>
        </section>
      )}

      {/* The same trip's other versions (docs/plans/QUOTE-VERSIONS.md, stage 3) */}
      {versions.length > 0 && (
        <section id="versions" className={`${t.sectionTight} ${t.versions}`}>
          <div className={t.wrap}>
            <p className={s.eyebrow}>{thisVersion ? 'Your choices' : 'Still open to you'}</p>
            <h2 className={t.versionsTitle}>{thisVersion ? `One trip, ${versions.length} versions` : 'Other versions of this trip'}</h2>
            <p className={t.versionsText}>{thisVersion ? 'Choose one to see its days, its price and what it includes. You can accept one.' : 'Choose one to see its days, its price and what it includes.'}</p>
            <VersionSwitch options={versions} anchor="versions" />
          </div>
        </section>
      )}

      {/* At a glance, welcome, chapters */}
      <section className={t.section}>
        <div className={t.wrap}>
          <div className={t.head}>
            <p className={s.eyebrow}>At a glance</p>
            <h2 className={t.headTitle}>Programme overview</h2>
          </div>
          {glance.length > 0 && (
            <div className={t.glance}>
              {glance.map(g => (
                <div key={g.label} className={t.glanceCell}>
                  <div className={t.glanceLabel}>{g.label}</div>
                  <div className={t.glanceValue}>{g.value}</div>
                  {g.note && <div className={t.glanceNote}>{g.note}</div>}
                </div>
              ))}
            </div>
          )}
          {(writing.opening || welcome) && (
            <div className={t.welcome}>
              <h2 className={t.welcomeTitle}>{welcome?.heading ?? (totalDays > 1 ? 'Your journey.' : 'Your day.')}</h2>
              <div>
                {(writing.opening ?? [welcome!.text]).map((p, i) => (
                  <p key={i} className={i === 0 ? t.welcomeText : t.welcomeMore}>{p}</p>
                ))}
              </div>
            </div>
          )}
          {chapters.length > 0 && (
            <div className={t.chapters}>
              {chapters.map(c => (
                <div key={c.numeral} className={t.chapter}>
                  <div className={t.chapterNum}>{c.numeral}</div>
                  <h3 className={t.chapterTitle}>{c.title}</h3>
                  {c.summary && <p className={t.chapterText}>{c.summary}</p>}
                  <div className={t.chapterDays}>{c.firstDay === c.lastDay ? `Day ${c.firstDay}` : `Days ${c.firstDay} — ${c.lastDay}`}</div>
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
              <p className={s.eyebrow}>Day by day</p>
              <h2 className={t.headTitle}>Your journey</h2>
            </div>
            {data.map && (
              <div style={{ marginBottom: 48 }}>
                <ItineraryMap defaultExpanded forClient title="Your route" color={look.palette.primary}
                  days={data.map.days} cities={data.map.cities} pins={data.map.pins} />
              </div>
            )}
            {storyDays.map((d, i) => {
              const st = dayStory(d, services, i === 0, i === storyDays.length - 1)
              return (
                <article key={d.dayNumber} className={t.day}>
                  <header className={t.dayHead}>
                    <div className={t.dayNumber}>{pad(d.dayNumber)}</div>
                    <div>
                      {st.date && <div className={t.dayDate}>{day(st.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })?.replace(/,/g, ' ·')}</div>}
                      <h3 className={t.dayTitle}>{st.title}</h3>
                      {st.subtitle && <p className={t.daySubtitle}>{st.subtitle}</p>}
                      {st.facts.length > 0 && <div className={t.dayFacts}>{st.facts.join(' · ')}</div>}
                    </div>
                  </header>
                  {(data.sitePhotos[d.dayNumber]?.length ?? 0) > 0 && (
                    <div className={t.dayPhotos}>
                      {data.sitePhotos[d.dayNumber].map(ph => (
                        <figure key={ph.url} className={t.dayPhoto}>
                          {/* eslint-disable-next-line @next/next/no-img-element -- the company's own photo of the site */}
                          <img src={ph.url} alt={ph.name} loading="lazy" />
                          <figcaption>{ph.name}</figcaption>
                        </figure>
                      ))}
                    </div>
                  )}
                  {writing.days.has(d.dayNumber)
                    ? writing.days.get(d.dayNumber)!.map((p, j) => <p key={j} className={t.dayText}>{p}</p>)
                    : st.description && <p className={t.dayText}>{st.description}</p>}
                  {st.timeline.length > 0 && (
                    <ol className={t.timeline}>
                      {st.timeline.map((stop, j) => (
                        <li key={j} className={t.stop}>
                          <div className={t.stopLabel}>{stop.label}</div>
                          <div className={t.stopRail}><span className={`${t.stopDot} ${stop.label ? '' : t.stopDotQuiet}`} /></div>
                          <div className={t.stopBody}>
                            <p className={t.stopHeading}>{stop.heading}</p>
                            {stop.text && <p className={t.stopText}>{stop.text}</p>}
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
            <p className={s.eyebrow}>Your trip</p>
            <h2 className={t.priceTitle}>
              Your booking, payments and travellers
            </h2>
            {!booked.portalToken ? (
              <p className={s.notice} style={{ marginTop: 34 }}>
                Your booking details are no longer shown here. Contact us for anything you need.
              </p>
            ) : verified ? (
              <>
                <div className={t.tripLines}>
                  {confirmationLines(asConfirmation(booked.booking, quote)).map(l => (
                    <div key={l.label} className={t.tripLine}>
                      <span className={t.tripLineLabel}>{l.label}</span>
                      <span className={t.tripLineValue}>{l.value}</span>
                    </div>
                  ))}
                </div>
                {tripTeam && <TripTeam {...tripTeam} />}
                {documents && <TripDocuments token={token} docs={documents} />}
                <div className={t.tripPanel}>
                  <PortalContent token={booked.portalToken} scope="booking" />
                </div>
                <div className={t.report}>
                  <ReportProblem endpoint={`/api/q/${token}/report`} brandHex={look.palette.primary} />
                </div>
              </>
            ) : (
              <div className={t.tripGate}>
                <h3 className={t.tripGateTitle}>Confirm it&rsquo;s you</h3>
                <p className={t.tripGateText}>
                  Your payments and your travellers&rsquo; details, passports included, open once you enter the booking number or the lead traveller&rsquo;s family name.
                </p>
                <VerifyGate token={booked.portalToken} />
              </div>
            )}
          </div>
        </section>
      )}

      {/* Price */}
      {!booked && !noPrice && <section id="your-price" className={`${t.section} ${t.price}`}>
        <div className={t.priceInner}>
          <p className={s.eyebrow}>Your price</p>
          <h2 className={t.priceTitle}>Everything above, for one price</h2>
          {thisVersion && <VersionSwitch options={versions} anchor="your-price" />}
          {showPrice && (
            <>
              {quote.sale && (
                <div className={t.priceSub}>
                  {quote.sale.name}: {formatMoney(quote.sale.discount, quote.currency)} off the regular price of <s>{formatMoney(quote.sale.regularTotal, quote.currency)}</s>
                </div>
              )}
              <div className={t.priceFigure}>{formatMoney(quote.totalPrice, quote.currency)}</div>
              <div className={t.priceSub}>
                Total for {quote.party ?? `${quote.numTravelers ?? ''} ${quote.numTravelers === 1 ? 'traveller' : 'travellers'}`}
                {quote.pricePerPerson && !quote.priceRows ? ` · ${formatMoney(quote.pricePerPerson, quote.currency)} per person` : ''}
              </div>
              {quote.priceRows && (
                <dl className={t.priceRows}>
                  {quote.priceRows.map(row => (
                    <div key={`${row.label}-${row.price}`}><dt>{row.label}</dt><dd>{rowPrice(row, v => formatMoney(v, quote.currency))}</dd></div>
                  ))}
                </dl>
              )}
              {quote.validUntil && state === 'open' && <div className={t.priceValid}>{quote.sale ? 'Sale price until' : 'Valid until'} {day(quote.validUntil)}</div>}
              {deposit && (state === 'open' || state === 'accepted') && (
                <div className={t.priceValid}>
                  {deposit.percent != null
                    ? <>To confirm: a {deposit.percent}% deposit{deposit.amount != null ? ` (${formatMoney(deposit.amount, quote.currency)})` : ''}. The balance before or on arrival, as agreed with your travel advisor.</>
                    : <>To confirm: a deposit, with the balance before or on arrival, as agreed with your travel advisor.</>}
                </div>
              )}
            </>
          )}
          <div className={t.priceBox}>
            {state === 'expired' && <p className={s.notice}>{data.otherChosen
              ? 'You accepted another version of this trip, so this one is closed. Contact us if you would like to change.'
              : 'This quote has expired. Contact us and we will send you an updated price.'}
              {data.otherChosen && data.versions.acceptedToken && <>{' '}<a href={`/q/${data.versions.acceptedToken}`}>Open the version you accepted</a>.</>}</p>}
            {state === 'updated' && <p className={s.notice}>This quote has been updated since this link was sent. Contact us for the latest version.</p>}
            {state === 'declined' && <p className={s.notice}>You told us this quote is not for you. If you change your mind, just contact us.</p>}
            {state === 'accepted' && (
              <p className={s.notice}>
                Thank you{link.accepted_name ? `, ${link.accepted_name}` : ''}. You accepted this quote on {day(link.accepted_at)}. We will be in touch with the next steps.
              </p>
            )}
            {state === 'closed' && <p className={s.notice}>This quote is closed. Contact us if you have any questions.</p>}
            <QuoteActions
              key={token}
              token={token}
              version={thisVersion ? `${thisVersion.label}: ${formatMoney(thisVersion.total, thisVersion.currency)}` : null}
              canAccept={canAccept && !staff}
              staff={staff}
              firstName={quote.firstName}
              askHref={askHref}
              pdfHref={showPrice ? `/api/q/${token}/pdf` : null}
            />
          </div>
        </div>
      </section>}

      {/* What the price covers */}
      {includedList.length > 0 && (
        <section className={t.section}>
          <div className={t.wrap}>
            <div className={t.head}>
              <p className={s.eyebrow}>{noPrice ? 'Your trip' : 'In the price'}</p>
              <h2 className={t.headTitle}>What is included</h2>
            </div>
            <div className={t.cover}>
              {includedList.map(c => (
                <div key={c.heading} className={t.coverItem}>
                  <span className={`${t.coverMark} ${t.coverMarkYes}`} aria-hidden>✓</span>
                  <div>
                    <p className={t.coverHeading}>{c.heading}</p>
                    {c.text && <p className={t.coverText}>{c.text}</p>}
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
            <p className={s.eyebrow}>Please note</p>
            <h2 className={t.headTitle}>What is not included</h2>
          </div>
          <div className={t.cover}>
            {notIncluded.map(c => (
              <div key={c.heading} className={t.coverItem}>
                <span className={t.coverMark} aria-hidden>×</span>
                <div>
                  <p className={t.coverHeading}>{c.heading}</p>
                  {c.text && <p className={t.coverText}>{c.text}</p>}
                </div>
              </div>
            ))}
          </div>
          {quote.clientNotes && (
            <div style={{ marginTop: 48 }}>
              <p className={s.eyebrow}>A note for you</p>
              <p style={{ whiteSpace: 'pre-line', margin: 0 }}>{quote.clientNotes}</p>
            </div>
          )}
        </div>
      </section>

      {/* Closing and chat */}
      <section className={`${t.section} ${t.closing}`} style={{ background: 'var(--cp-band)' }}>
        <div className={t.wrap}>
          <div className={t.ornament} aria-hidden>✦</div>
          <h2 className={t.closingTitle}>We look forward to welcoming you.</h2>
          <p className={t.closingText}>
            Anything you would like to change, add or ask about, tell us {noPrice ? '' : 'here or '}on {wa ? 'WhatsApp' : 'email'}: we will shape the trip with you.
          </p>
          <p className={t.closingNote}>Dietary needs, mobility, celebrations: they are best shared with us in advance.</p>
          {data.itineraryId && !noPrice && (
            <QuoteChat key={token} token={token} companyName={look.companyName} initialMessages={messages} disabled={staff} />
          )}
          <div className={t.closingName}>{look.companyName}</div>
        </div>
      </section>
    </CustomerFrame>
  )
}
