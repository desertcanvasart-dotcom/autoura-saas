import type { Metadata } from 'next'
import { cache } from 'react'
import { notFound } from 'next/navigation'
import { adminDb, createAuthenticatedClient } from '@/lib/supabase-server'
import { loadCustomerLook } from '@/lib/customer-page/load-look'
import { waDigits, type CustomerLook } from '@/lib/customer-page/look'
import { pageAllowedHere } from '@/lib/customer-page/host-check'
import CustomerFrame, { customerStyles as s } from '@/components/customer-page/CustomerFrame'
import t from '@/components/customer-page/trip-story.module.css'
import { loadLiveSend } from '@/lib/trip-plans/send-server'
import { readSnapshot, snapshotFacts } from '@/lib/trip-plans/send'
import { dayDates, planCities, shortDate } from '@/lib/trip-plans/core'
import PlanAnswer from './PlanAnswer'
import ViewPing from './ViewPing'

// ============================================
// THE TRIP PLAN PAGE — public, token-gated, no price
// ============================================
// docs/plans/TRIP-PLAN-FIRST.md, stage B. The plan as it was sent (the
// sending's snapshot), in the company's look: the facts, then day by day.
// The customer answers "This works for us" or "I'd like changes". No price,
// supplier or hotel name exists in a plan, so none can show.
//
// Same security shape as the quote page: public through the middleware list,
// but only a token of a live sending opens (anything else is a plain 404);
// every read is the service role on the server. A signed-in member of the
// company sees it as a preview: not counted, and the buttons do nothing.

export const dynamic = 'force-dynamic'

const load = cache(async (token: string) => {
  const db = adminDb()
  const send = await loadLiveSend(db, token, new Date())
  const snapshot = send ? readSnapshot(send.snapshot) : null
  if (!send || !snapshot) return null
  const look = await loadCustomerLook(db, send.tenant_id)
  return { send, snapshot, look }
})

async function isCompanyMember(tenantId: string): Promise<boolean> {
  try {
    const db = await createAuthenticatedClient()
    const { data: { user } } = await db.auth.getUser()
    if (!user) return false
    const { data } = await db.from('tenant_members').select('user_id').eq('tenant_id', tenantId).eq('user_id', user.id).eq('status', 'active').maybeSingle()
    return !!data
  } catch {
    return false
  }
}

function contactHref(look: CustomerLook, subject: string): string | null {
  const wa = waDigits(look.whatsapp ?? look.phone)
  if (wa) return `https://wa.me/${wa}?text=${encodeURIComponent(`Hello ${look.companyName}, about ${subject}: `)}`
  return look.email ? `mailto:${look.email}?subject=${encodeURIComponent(subject)}` : null
}

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params
  const data = await load(token)
  const robots = { index: false, follow: false }
  if (!data) return { title: 'Not found', robots }
  const title = `${data.snapshot.name} — ${data.look.companyName || 'Your trip plan'}`
  const description = `Your trip plan, day by day${data.look.companyName ? `, from ${data.look.companyName}` : ''}.`
  return { title, description, robots, referrer: 'no-referrer', openGraph: { title, description, siteName: data.look.companyName || undefined, type: 'website' } }
}

const pad = (n: number) => String(n).padStart(2, '0')

export default async function TripPlanPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const data = await load(token)
  if (!data) notFound()
  const { send, snapshot, look } = data
  if (!(await pageAllowedHere(adminDb(), send.tenant_id))) notFound()
  const staff = await isCompanyMember(send.tenant_id)
  const facts = snapshotFacts(snapshot)
  const dates = dayDates(snapshot.startDate, snapshot.days.length)
  const cities = planCities(snapshot.days)
  const ask = contactHref(look, snapshot.name)

  return (
    <CustomerFrame look={look} staffPreview={staff} headerCta={ask ? <a className={`${s.button} ${s.buttonSmall}`} href={ask}>Contact us</a> : null}>
      {!staff && <ViewPing token={token} />}

      <section className={t.hero}>
        <div className={t.heroShade} />
        <div className={t.heroInner}>
          <div className={t.heroTop}>
            <span className={t.heroTopBrand}>{look.companyName}</span>
            <span className={t.heroTopRef}>Trip plan</span>
          </div>
          <div className={t.heroCenter}>
            <h1 className={t.heroTitle}>{snapshot.name}</h1>
            {cities.length > 1 && <p className={t.heroCities}>{cities.slice(0, 7).join(' · ')}</p>}
            <p className={t.heroLede}>
              {snapshot.firstName ? `${snapshot.firstName}, here` : 'Here'} is the plan for your trip, day by day. Tell us if it works for you, or what you would like to change.
            </p>
            {look.companyName && <p className={t.heroSign}>Planned for you by {look.companyName}</p>}
          </div>
          {facts.length > 0 && (
            <div className={t.heroFacts}>
              {facts.slice(0, 4).map(f => <div key={f.label} className={t.heroFact}>{f.label}<strong>{f.value}</strong></div>)}
            </div>
          )}
        </div>
      </section>

      <section className={t.sectionTight}>
        <div className={t.wrap}>
          <div className={t.head}>
            <p className={s.eyebrow}>Day by day</p>
            <h2 className={t.headTitle}>Your journey</h2>
          </div>
          {snapshot.days.map((d, i) => {
            const meals = (['breakfast', 'lunch', 'dinner'] as const).filter(m => d.meals[m])
            const night = d.overnight || (i < snapshot.days.length - 1 ? d.city : '')
            const dayFacts = [
              d.city,
              d.travel,
              meals.length ? `Meals: ${meals.join(', ')}` : '',
              night ? `Night in ${night}` : '',
            ].filter(Boolean)
            return (
              <article key={i} className={t.day}>
                <header className={t.dayHead}>
                  <div className={t.dayNumber}>{pad(i + 1)}</div>
                  <div>
                    {dates[i] && <div className={t.dayDate}>{shortDate(dates[i])}</div>}
                    <h3 className={t.dayTitle}>{d.title || d.city || 'Free day'}</h3>
                    {dayFacts.length > 0 && <div className={t.dayFacts}>{dayFacts.join(' · ')}</div>}
                  </div>
                </header>
                {d.description && <p className={t.dayText}>{d.description}</p>}
                {d.sights.length > 0 && <p className={t.dayText}><strong>Visits:</strong> {d.sights.join(', ')}</p>}
              </article>
            )
          })}
        </div>
      </section>

      <section className={`${t.section} ${t.price}`}>
        <div className={t.priceInner}>
          <p className={s.eyebrow}>Next step</p>
          <h2 className={t.priceTitle}>Does this plan suit you?</h2>
          <p className={s.notice} style={{ marginTop: 24 }}>
            {send.answer === 'agreed'
              ? `Thank you${send.answer_name ? `, ${send.answer_name}` : ''}: you told us this plan works for you. We are preparing the price.`
              : send.answer === 'changes'
                ? 'Thank you: we have your changes and will send you a new plan.'
                : "There is no price yet: we'll send it as soon as the plan suits you."}
          </p>
          <div style={{ marginTop: 24 }}>
            <PlanAnswer token={token} staff={staff} firstName={snapshot.firstName} askHref={ask} answered={send.answer} />
          </div>
        </div>
      </section>

      <section className={`${t.section} ${t.closing}`} style={{ background: 'var(--cp-band)' }}>
        <div className={t.wrap}>
          <div className={t.ornament} aria-hidden>✦</div>
          <h2 className={t.closingTitle}>We are here for you</h2>
          <p className={t.closingText}>Any question about the plan, just write to us{ask?.startsWith('https://wa.me') ? ' on WhatsApp' : ''}.</p>
          <div className={t.closingName}>{look.companyName}</div>
        </div>
      </section>
    </CustomerFrame>
  )
}
