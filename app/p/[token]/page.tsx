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
import { readSnapshot, snapshotFacts, snapshotOptions } from '@/lib/trip-plans/send'
import { dayDates, optionLetter, planCities, type PlanDay } from '@/lib/trip-plans/core'
import { planAnswerWords, planDate, planLanguage, planOptionName, planWords, type PlanWords } from '@/lib/customer-language/trip-plan-words'
import { travellerPageWords } from '@/lib/customer-language/traveller-page-words'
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

function contactHref(look: CustomerLook, subject: string, w: PlanWords): string | null {
  const wa = waDigits(look.whatsapp ?? look.phone)
  if (wa) return `https://wa.me/${wa}?text=${encodeURIComponent(w.askText(look.companyName, subject))}`
  return look.email ? `mailto:${look.email}?subject=${encodeURIComponent(subject)}` : null
}

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params
  const data = await load(token)
  const robots = { index: false, follow: false }
  if (!data) return { title: 'Not found', robots }
  const w = planWords(data.snapshot.language)
  const title = `${data.snapshot.name} — ${data.look.companyName || w.tabTitle}`
  const description = w.tabText(data.look.companyName)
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
  const language = planLanguage(snapshot.language)
  const w = planWords(language)
  const facts = snapshotFacts(snapshot)
  const all = snapshotOptions(snapshot)
  const many = all.length > 1
  const cities = planCities(all.flatMap(o => o.days))
  const chosen = send.answer === 'agreed' && send.answer_option !== null ? all[send.answer_option] : null
  const ask = contactHref(look, snapshot.name, w)

  return (
    <CustomerFrame look={look} lang={language} words={travellerPageWords(language)} staffPreview={staff} headerCta={ask ? <a className={`${s.button} ${s.buttonSmall}`} href={ask}>{w.contact}</a> : null}>
      {!staff && <ViewPing token={token} />}

      <section className={t.hero}>
        <div className={t.heroShade} />
        <div className={t.heroInner}>
          <div className={t.heroTop}>
            <span className={t.heroTopBrand}>{look.companyName}</span>
            <span className={t.heroTopRef}>{w.pdfTitle}</span>
          </div>
          <div className={t.heroCenter}>
            <h1 className={t.heroTitle}>{snapshot.name}</h1>
            {cities.length > 1 && <p className={t.heroCities}>{cities.slice(0, 7).join(' · ')}</p>}
            <p className={t.heroLede}>
              {many
                ? w.ledeOptions(snapshot.firstName, all.length)
                : w.ledePlan(snapshot.firstName)}
            </p>
            {look.companyName && <p className={t.heroSign}>{w.plannedBy(look.companyName)}</p>}
          </div>
          {facts.length > 0 && (
            <div className={t.heroFacts}>
              {facts.slice(0, 4).map(f => <div key={f.label} className={t.heroFact}>{f.label}<strong>{f.value}</strong></div>)}
            </div>
          )}
        </div>
      </section>

      {many && (
        <section className={t.sectionTight}>
          <div className={t.wrap}>
            <div className={t.head}>
              <p className={s.eyebrow}>{w.yourOptions}</p>
              <h2 className={t.headTitle}>{w.waysToDoIt(all.length)}</h2>
            </div>
            <div className={t.glance} style={{ gridTemplateColumns: `repeat(${all.length}, 1fr)` }}>
              {all.map((o, k) => (
                <a key={k} href={`#option-${optionLetter(k).toLowerCase()}`} className={t.glanceCell} style={{ display: 'block', color: 'inherit', textDecoration: 'none' }}>
                  <span className={t.glanceLabel} style={{ display: 'block' }}>{w.option(optionLetter(k))}</span>
                  <span className={t.glanceValue} style={{ display: 'block' }}>{o.label || w.days(o.days.length)}</span>
                  <span className={t.glanceLabel} style={{ display: 'block' }}>{w.days(o.days.length)} · {planCities(o.days).join(w.comma)}</span>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {all.map((o, k) => (
        <section key={k} id={many ? `option-${optionLetter(k).toLowerCase()}` : undefined} className={t.sectionTight}>
          <div className={t.wrap}>
            <div className={t.head}>
              <p className={s.eyebrow}>{many ? w.optionDayByDay(optionLetter(k)) : w.dayByDay}</p>
              <h2 className={t.headTitle}>{many ? o.label || planOptionName(o, k, w) : w.yourJourney}</h2>
            </div>
            <PlanDays days={o.days} startDate={snapshot.startDate} w={w} />
          </div>
        </section>
      ))}

      <section className={`${t.section} ${t.price}`}>
        <div className={t.priceInner}>
          <p className={s.eyebrow}>{w.nextStepTitle}</p>
          <h2 className={t.priceTitle}>{many ? w.whichPlan : w.doesItSuit}</h2>
          <p className={s.notice} style={{ marginTop: 24 }}>
            {send.answer === 'agreed'
              ? w.thanksAgreed(send.answer_name, chosen ? planOptionName(chosen, send.answer_option ?? 0, w) : null)
              : send.answer === 'changes'
                ? w.thanksChanges
                : w.nextStep}
          </p>
          <div style={{ marginTop: 24 }}>
            <PlanAnswer token={token} staff={staff} firstName={snapshot.firstName} askHref={ask} answered={send.answer}
              options={many ? all.map((o, k) => planOptionName(o, k, w)) : []} answeredOption={send.answer_option} w={planAnswerWords(language)} />
          </div>
        </div>
      </section>

      <section className={`${t.section} ${t.closing}`} style={{ background: 'var(--cp-band)' }}>
        <div className={t.wrap}>
          <div className={t.ornament} aria-hidden>✦</div>
          <h2 className={t.closingTitle}>{w.hereForYou}</h2>
          <p className={t.closingText}>{w.anyQuestion(!!ask?.startsWith('https://wa.me'))}</p>
          <div className={t.closingName}>{look.companyName}</div>
        </div>
      </section>
    </CustomerFrame>
  )
}

function PlanDays({ days, startDate, w }: { days: PlanDay[]; startDate: string | null; w: PlanWords }) {
  const dates = dayDates(startDate, days.length)
  return (
    <>
      {days.map((d, i) => {
        const meals = (['breakfast', 'lunch', 'dinner'] as const).filter(m => d.meals[m]).map(m => w[m])
        const night = d.overnight || (i < days.length - 1 ? d.city : '')
        const dayFacts = [d.city, d.travel, meals.length ? `${w.meals} ${meals.join(w.comma)}` : '', night ? w.night(night) : ''].filter(Boolean)
        return (
          <article key={i} className={t.day}>
            <header className={t.dayHead}>
              <div className={t.dayNumber}>{pad(i + 1)}</div>
              <div>
                {dates[i] && <div className={t.dayDate}>{planDate(dates[i], w)}</div>}
                <h3 className={t.dayTitle}>{d.title || d.city || w.freeDay}</h3>
                {dayFacts.length > 0 && <div className={t.dayFacts}>{dayFacts.join(' · ')}</div>}
              </div>
            </header>
            {d.description && <p className={t.dayText}>{d.description}</p>}
            {d.sights.length > 0 && <p className={t.dayText}><strong>{w.visits}</strong> {d.sights.join(w.comma)}</p>}
          </article>
        )
      })}
    </>
  )
}
