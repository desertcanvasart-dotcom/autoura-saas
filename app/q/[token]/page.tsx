import type { Metadata } from 'next'
import { cache } from 'react'
import { notFound } from 'next/navigation'
import { adminDb, createAuthenticatedClient } from '@/lib/supabase-server'
import { formatMoney } from '@/lib/currency-totals'
import { loadQuotePage } from '@/lib/quotes/quote-page-data'
import { waDigits } from '@/lib/customer-page/look'
import CustomerFrame, { customerStyles as s } from '@/components/customer-page/CustomerFrame'
import QuoteActions from './QuoteActions'
import ViewPing from './ViewPing'

// ============================================
// THE QUOTE WEB PAGE — public, token-gated
// ============================================
// docs/plans/QUOTE-WEB-PAGE-ASSESSMENT.md. The customer's first look at their
// quote, in the company's own website look (lib/customer-page/look.ts). Sent
// with the PDF, or instead of it, as the person sending chose.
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

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params
  const data = await load(token)
  const robots = { index: false, follow: false }
  if (!data) return { title: 'Not found', robots }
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
  const t = new Date(`${d.slice(0, 10)}T12:00:00Z`)
  return Number.isNaN(t.getTime()) ? null : t.toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' })
}
const title = (v: string | null) => (v ? v.charAt(0).toUpperCase() + v.slice(1) : null)

export default async function QuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const data = await load(token)
  if (!data) notFound()

  const { look, quote, state, days, heroImageUrl, link } = data
  const staff = await isCompanyMember(link.tenant_id)
  const showPrice = state === 'open' || state === 'accepted' || state === 'closed'
  const canAccept = state === 'open'
  const wa = waDigits(look.whatsapp ?? look.phone)
  const askText = `Hello ${look.companyName}, about my quote ${quote.quoteNumber} (${quote.tripName}): `
  const askHref = wa
    ? `https://wa.me/${wa}?text=${encodeURIComponent(askText)}`
    : look.email
      ? `mailto:${look.email}?subject=${encodeURIComponent(`Quote ${quote.quoteNumber}`)}`
      : null
  const dates = [day(quote.startDate), day(quote.endDate)].filter(Boolean).join(' – ')

  return (
    <CustomerFrame
      look={look}
      staffPreview={staff}
      headerCta={canAccept
        ? <a className={`${s.button} ${s.buttonSmall}`} href="#your-price">Accept this quote</a>
        : askHref ? <a className={`${s.button} ${s.buttonSmall}`} href={askHref}>Contact us</a> : null}
    >
      {!staff && <ViewPing token={token} />}

      {/* Hero */}
      <section className={s.hero}>
        <div className={`${s.container} ${s.heroGrid}`}>
          <div>
            <p className={s.eyebrow}>Your quote · {quote.quoteNumber}</p>
            <h1 className={s.display}>{quote.tripName}</h1>
            <p className={s.lede}>
              {quote.firstName ? `Dear ${quote.firstName}, ` : ''}here is the trip we have planned for you, with everything it includes and its price.
            </p>
            <div className={s.facts}>
              {dates && <span className={s.fact}>Dates<strong>{dates}</strong></span>}
              {quote.totalDays ? <span className={s.fact}>Length<strong>{quote.totalDays} days</strong></span> : null}
              {quote.numTravelers ? <span className={s.fact}>Travellers<strong>{quote.numTravelers}</strong></span> : null}
              {quote.tier && <span className={s.fact}>Service level<strong>{title(quote.tier)}</strong></span>}
            </div>
          </div>
          <div className={s.heroMedia}>
            {heroImageUrl
              // eslint-disable-next-line @next/next/no-img-element -- the company's own photo, any host
              ? <img src={heroImageUrl} alt={quote.tripName} />
              : <div className={s.heroPanel}>{quote.tripName}</div>}
          </div>
        </div>
      </section>

      {/* Price */}
      <section id="your-price" className={`${s.section} ${s.band}`}>
        <div className={s.narrow}>
          <p className={s.eyebrow}>Your price</p>
          <div className={s.priceCard}>
            {state === 'expired' && (
              <p className={s.notice}>This quote has expired. Contact us and we will send you an updated price.</p>
            )}
            {state === 'updated' && (
              <p className={s.notice}>This quote has been updated since this link was sent. Contact us for the latest version.</p>
            )}
            {state === 'declined' && (
              <p className={s.notice}>You told us this quote is not for you. If you change your mind, just contact us.</p>
            )}
            {showPrice && (
              <>
                <div className={s.priceRow}>
                  <div>
                    <div className={s.priceBig}>{formatMoney(quote.totalPrice, quote.currency)}</div>
                    <div className={`${s.muted} ${s.small}`} style={{ marginTop: 8 }}>
                      Total for {quote.numTravelers ?? ''} {quote.numTravelers === 1 ? 'traveller' : 'travellers'}
                      {quote.pricePerPerson ? ` · ${formatMoney(quote.pricePerPerson, quote.currency)} per person` : ''}
                    </div>
                  </div>
                  {quote.validUntil && state === 'open' && (
                    <div className={`${s.small} ${s.muted}`}>Valid until<br /><strong style={{ color: 'var(--cp-ink)' }}>{day(quote.validUntil)}</strong></div>
                  )}
                </div>
                {state === 'accepted' && (
                  <p className={s.notice} style={{ marginTop: 22 }}>
                    Thank you{link.accepted_name ? `, ${link.accepted_name}` : ''}. You accepted this quote on {day(link.accepted_at)}. We will be in touch with the next steps.
                  </p>
                )}
                {state === 'closed' && (
                  <p className={s.notice} style={{ marginTop: 22 }}>This quote is closed. Contact us if you have any questions.</p>
                )}
              </>
            )}
            <QuoteActions
              token={token}
              canAccept={canAccept && !staff}
              staff={staff}
              firstName={quote.firstName}
              askHref={askHref}
              pdfHref={showPrice ? `/api/q/${token}/pdf` : null}
            />
          </div>
        </div>
      </section>

      {/* Day by day */}
      {days.length > 0 && (
        <section className={s.section}>
          <div className={s.narrow}>
            <p className={s.eyebrow}>Day by day</p>
            <h2 className={s.h2}>Your itinerary</h2>
            <ol className={s.days}>
              {days.map(d => {
                const chips = [
                  ...d.attractions,
                  d.lunchIncluded ? 'Lunch' : null,
                  d.dinnerIncluded ? 'Dinner' : null,
                  d.overnightCity && !d.isDeparture ? `Night in ${d.overnightCity}` : null,
                  d.isCruiseDay ? 'On the Nile' : null,
                ].filter((c): c is string => !!c)
                return (
                  <li key={d.dayNumber} className={s.day}>
                    <div className={s.dayNum}>Day<strong>{d.dayNumber}</strong></div>
                    <div>
                      <h3 className={s.h3}>{d.title || d.city || `Day ${d.dayNumber}`}</h3>
                      {(d.date || d.city) && (
                        <div className={`${s.small} ${s.muted}`} style={{ marginTop: 4 }}>
                          {[day(d.date, { weekday: 'long', day: 'numeric', month: 'long' }), d.city].filter(Boolean).join(' · ')}
                        </div>
                      )}
                      {d.description && <p className={s.dayText}>{d.description}</p>}
                      {chips.length > 0 && (
                        <div className={s.chips}>{chips.map(c => <span key={c} className={s.chip}>{c}</span>)}</div>
                      )}
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        </section>
      )}

      {/* Included, notes */}
      {(quote.included.length > 0 || quote.clientNotes) && (
        <section className={`${s.section} ${s.band}`}>
          <div className={s.narrow}>
            {quote.included.length > 0 && (
              <>
                <p className={s.eyebrow}>What the price covers</p>
                <h2 className={s.h2}>Included</h2>
                <ul className={s.included}>{quote.included.map(i => <li key={i}>{i}</li>)}</ul>
              </>
            )}
            {quote.clientNotes && (
              <div style={{ marginTop: quote.included.length > 0 ? 40 : 0 }}>
                <p className={s.eyebrow}>A note for you</p>
                <p style={{ whiteSpace: 'pre-line', margin: 0 }}>{quote.clientNotes}</p>
              </div>
            )}
          </div>
        </section>
      )}
    </CustomerFrame>
  )
}
