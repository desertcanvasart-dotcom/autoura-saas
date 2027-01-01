'use client'

// ============================================
// Publish — one tour page: review, approve, publish
// ============================================
// docs/publish/PLAN.md §10. Per language: the tour's facts as the page shows
// them (live from the records), and its written parts — overview,
// highlights, day narratives, search title/description, and in the second
// language the tour's own wording translated from the records (held to a
// faithfulness check: the same numbers, prices and dates). For each part, ask
// the engine for a draft, edit it (every edit is held to the same check as
// the engine: no number, price, date or policy outside a fact slot), and a
// manager approves it — which publishes a new version — or rejects it with a
// note that becomes the next draft's instruction. Facts never wait for any
// of this; approved text that the records have overtaken is withheld from
// the page until a new draft is approved.

import { use, useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, Sparkles, Check, X, Save, AlertTriangle, Globe, History, Flag } from 'lucide-react'
import { useRole } from '@/hooks/useRole'
import { capitalised, isWrittenLanguage, languageNameIn } from '@/lib/publish/languages'
import { showToast } from '@/app/contexts/ToastContext'
import { useI18n, type I18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'

type Seg = { type: 'text'; text: string; sources?: string[] } | { type: 'slot'; slot: string }
type Content =
  | { kind: 'overview'; segments: Seg[] }
  | { kind: 'highlights'; items: Seg[][] }
  | { kind: 'days'; days: Array<{ day: number; segments: Seg[] }> }
  | { kind: 'seo'; title: string; description: string }
  | { kind: 'labels'; items: Array<{ source: string; text: string }> }
type Part = Content['kind']
interface Check { ok: boolean; violations: Array<{ rule: string; match: string; segment?: number }>; flags: Array<{ match: string }>; notes?: string[] }
interface Draft { id: string; kind: string; content: Content & { empty?: true }; check_result: Check | null; status: string; origin: string; reviewer_note: string | null; created_at: string }
interface Detail {
  page: { id: string; kind: string; tourName: string; languages: string[] }
  locale: { id: string; language: string; slug: string; is_published: boolean; current_version_id: string | null }
  facts: null | { days: Array<{ day: number; title: string | null; city: string | null }>; publishable: { ok: boolean; reasons: string[] }; price: { status: string } }
  rate: null | RateView
  details: null | TourDetails
  narrative: { overview: Seg[] | null; highlights: Seg[][] | null; days: Array<{ day: number }>; seo: unknown; labels?: Record<string, string>; stale: string[] }
  drafts: Draft[]
  versions: Array<{ id: string; version_no: number; reason: string; approver_name: string | null; approved_at: string }>
}

type Band = { minPax: number; maxPax: number; perPerson: number }
type Stop = { time: string | null; name: string }
type QA = { question: string; answer: string }
interface TourDetails {
  meetingPoint: string | null
  guideLanguages: string[]
  durationHours: number | null
  stops: Stop[] | null
  faq: Record<string, QA[]>
}
/** The languages a guide can be said to speak (lib/publish/admin.ts GUIDE_LANGUAGES). */
const GUIDE_LANGUAGES = ['en', 'fr', 'es', 'de', 'it', 'pt', 'nl', 'ru', 'pl', 'zh', 'ja', 'ko', 'ar'] as const
interface RateView {
  language: string
  guideLanguage: string
  proposal: { currency: string; tier: string | null; tierLabel: string | null; range: { min: number; max: number } | null; bands: Band[]; missing: number[]; reasons: string[] }
  saved: { tier: string; currency: string; bands: Band[]; approvedAt: string | null; approverName: string | null; carried: boolean } | null
  status: 'none' | 'in_step' | 'changed'
  languages: Array<{ language: string; guideLanguage: string; approved: boolean; carried: boolean; currency: string | null; fromPrice: number | null }>
}


const PARTS: Array<{ part: Part; label: string; help: string }> = [
  // Second language only: the tour's own wording from the records, translated.
  { part: 'labels', label: msg('Tour wording in this language'), help: msg('The tour name, day titles, sights, highlights and what is included — translated from your records. Numbers, prices and dates must stay exactly as they are.') },
  { part: 'overview', label: msg('Overview'), help: msg('Two short paragraphs at the top of the page.') },
  { part: 'highlights', label: msg('Highlights'), help: msg('Three to six short lines.') },
  { part: 'days', label: msg('Day by day'), help: msg('A few sentences under each day of the itinerary.') },
  { part: 'seo', label: msg('Search title and description'), help: msg('What search engines show.') },
]
const SLOT_LABEL: Record<string, string> = {
  price_from: msg('price from'), duration: msg('duration'), group_size: msg('group size'),
  departure_days: msg('departure days'), next_departure: msg('next departure'), cancellation: msg('cancellation terms'),
}
const OPEN = ['draft', 'in_review', 'failed_check']
const STATUS: Record<string, { label: string; tone: string }> = {
  in_review: { label: msg('Ready for review'), tone: 'bg-blue-50 text-blue-700 border-blue-200' },
  failed_check: { label: msg('States a fact — fix before approving'), tone: 'bg-red-50 text-red-700 border-red-200' },
  draft: { label: msg('Draft'), tone: 'bg-gray-50 text-gray-700 border-gray-200' },
  rejected: { label: msg('Rejected'), tone: 'bg-gray-50 text-gray-600 border-gray-200' },
}
// For translated wording: what the faithfulness check found changed.
const LABEL_RULE: Record<string, string> = {
  digit: msg('its numbers differ from the original'), currency: msg('its price or currency differs'), number_word: msg('a number was added or dropped'),
  date: msg('its dates or weekdays differ'),
}

const RULE: Record<string, string> = {
  digit: msg('a number'), roman_numeral: msg('a Roman numeral'), number_word: msg('a number in words'), currency: msg('a price or currency'),
  date: msg('a date or schedule'), policy: msg('a price, policy or promise word'),
}

const STALE_PART: Record<string, string> = { overview: msg('overview'), highlights: msg('highlights'), seo: msg('search title and description') }
const VERSION_REASON: Record<string, string> = { fact_refresh: msg('fact refresh'), rule_auto: msg('rule auto') }

async function call(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) } })
  const json = await res.json().catch(() => ({ success: false, error: `HTTP ${res.status}` }))
  if (!json.success) throw new Error(json.error || msg('Something went wrong'))
  return json.data
}

function SegmentsEditor({ segments, onChange }: { segments: Seg[]; onChange: (s: Seg[]) => void }) {
  const { t } = useI18n()
  return (
    <div className="space-y-2">
      {segments.map((s, i) => s.type === 'slot' ? (
        <span key={i} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-primary-500/10 text-primary-500 mr-2" title={t('Filled from your records when the page is shown')}>
          [{t(SLOT_LABEL[s.slot] ?? s.slot)}]
          <button type="button" aria-label={t('Remove this fact')} onClick={() => onChange(segments.filter((_, j) => j !== i))}><X className="h-3 w-3" /></button>
        </span>
      ) : (
        <textarea key={i} value={s.text} rows={Math.min(8, Math.max(2, Math.ceil(s.text.length / 90)))}
          onChange={e => onChange(segments.map((x, j) => j === i ? { ...x, text: e.target.value } as Seg : x))}
          className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:border-primary-500 focus:ring-1 focus:ring-primary-500" />
      ))}
    </div>
  )
}

function ContentEditor({ content, onChange, dayTitles }: { content: Content; onChange: (c: Content) => void; dayTitles: Map<number, string> }) {
  const { t } = useI18n()
  switch (content.kind) {
    case 'overview':
      return <SegmentsEditor segments={content.segments} onChange={segments => onChange({ ...content, segments })} />
    case 'highlights':
      return (
        <ol className="space-y-2 list-decimal pl-5">
          {content.items.map((item, i) => (
            <li key={i}><SegmentsEditor segments={item} onChange={s => onChange({ ...content, items: content.items.map((x, j) => j === i ? s : x) })} /></li>
          ))}
        </ol>
      )
    case 'days':
      return (
        <div className="space-y-3">
          {content.days.map((d, i) => (
            <div key={d.day}>
              <p className="text-xs font-medium text-gray-500 mb-1">{t('Day {day}', { day: d.day })}{dayTitles.get(d.day) ? ` — ${dayTitles.get(d.day)}` : ''}</p>
              <SegmentsEditor segments={d.segments} onChange={s => onChange({ ...content, days: content.days.map((x, j) => j === i ? { ...x, segments: s } : x) })} />
            </div>
          ))}
        </div>
      )
    case 'labels':
      return (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-gray-500"><th className="py-1 pr-3 font-medium w-2/5">{t('In your records')}</th><th className="py-1 font-medium">{t('On the page')}</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {content.items.map((item, i) => (
              <tr key={item.source}>
                <td className="py-1.5 pr-3 text-gray-600 align-top">{item.source}</td>
                <td className="py-1.5">
                  <input value={item.text} aria-label={t('Translation of {wording}', { wording: item.source })}
                    onChange={e => onChange({ ...content, items: content.items.map((x, j) => j === i ? { ...x, text: e.target.value } : x) })}
                    className="w-full text-sm border border-gray-300 rounded-md px-2 py-1 focus:border-primary-500 focus:ring-1 focus:ring-primary-500" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )
    case 'seo':
      return (
        <div className="space-y-2">
          <label className="block text-xs text-gray-500">{t('Title')} ({content.title.length}/60)
            <input value={content.title} onChange={e => onChange({ ...content, title: e.target.value })} className="mt-1 w-full text-sm border border-gray-300 rounded-md px-3 py-2" />
          </label>
          <label className="block text-xs text-gray-500">{t('Description')} ({content.description.length}/155)
            <textarea value={content.description} rows={3} onChange={e => onChange({ ...content, description: e.target.value })} className="mt-1 w-full text-sm border border-gray-300 rounded-md px-3 py-2" />
          </label>
        </div>
      )
  }
}

const money = (n: number, currency: string, locale: string) =>
  new Intl.NumberFormat(locale === 'en-GB' ? 'en' : locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(Math.round(n))
const paxLabel = (b: Band) => (b.minPax === b.maxPax ? `${b.minPax}` : `${b.minPax}\u2013${b.maxPax}`)

function BandList({ bands, currency }: { bands: Band[]; currency: string }) {
  const { t, locale } = useI18n()
  return (
    <table className="mt-2 text-sm">
      <thead><tr className="text-left text-gray-500"><th className="pr-6 font-normal">{t('Travellers')}</th><th className="font-normal">{t('Per person')}</th></tr></thead>
      <tbody>{bands.map(b => <tr key={b.minPax}><td className="pr-6">{paxLabel(b)}</td><td className="font-medium">{money(b.perPerson, currency, locale)}</td></tr>)}</tbody>
    </table>
  )
}

/** What stands between a tour and its price or its page, in the reader's words.
 *  The server writes these sentences with their figures in (lib/publish/public-rate.ts,
 *  tour-facts.ts); any other is a fixed phrase, or shows as it came. */
function reasonSaid(reason: string, language: string, { t, locale }: Pick<I18n, 't' | 'locale'>): string {
  const upTo = /^Prices go up to (\d+) travellers; the tour allows (\d+)\.$/.exec(reason)
  if (upTo) return t('Prices go up to {max} travellers; the tour allows {allowed}.', { max: upTo[1], allowed: upTo[2] })
  const unpriced = /^No price for (.+) travellers? — enter the rates these group sizes need\.$/.exec(reason)
  if (unpriced) return t('No price for these group sizes: {sizes}. Enter the rates they need.', { sizes: new Intl.ListFormat(locale, { type: 'conjunction' }).format(unpriced[1].split(/, | and /)) })
  if (/^The tour has no public price for an? .+-speaking guide yet/.test(reason)) {
    return t('The tour has no public price for a guide who speaks {language} yet — review the price and publish it.', { language: languageNameIn(language, locale) })
  }
  return t(reason)
}

/** The tour's public price for this page's guide language: today's proposal, what is approved, and approving it. */
function PublicPriceCard({ pageId, rate, canManage, onDone }: { pageId: string; rate: RateView; canManage: boolean; onDone: () => void }) {
  const { t, language, locale } = useI18n()
  const [busy, setBusy] = useState(false)
  const p = rate.proposal
  // In English the name the engine uses; elsewhere the reader's own word for it.
  const guide = languageNameIn(rate.language, locale)
  const ready = p.reasons.length === 0 && p.bands.length > 0
  async function approve() {
    setBusy(true)
    try {
      const r = await call(`/api/publish/pages/${pageId}/rate`, { method: 'POST', body: JSON.stringify({ bands: p.bands, language: rate.language }) })
      showToast('success', (r.warning && t(r.warning)) ?? t('{language} price published', { language: guide }))
      onDone()
    } catch (e) {
      showToast('error', t(e instanceof Error ? e.message : 'Failed'))
      onDone()
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="bg-white border border-gray-200 rounded-lg p-4 space-y-3">
      <div>
        <h3 className="font-medium text-gray-900">{t('Public price · {language}-speaking guide', { language: guide })}</h3>
        <p className="text-sm text-gray-500">{t('The {language} page sells this tour with a {language}-speaking guide, so its price uses that guide’s rate. Each language has its own price, published on its own; a language with no published price shows “price on request”. Every visitor sees one price per person for their group size — never a price by nationality. It is worked out from your rates at the higher of the EU and other-nationality figures, for every group size the tour allows, and goes on the website only when you publish it.', { language: guide })}</p>
      </div>
      {rate.languages.length > 1 && (
        <ul className="flex flex-wrap gap-2 text-xs">
          {rate.languages.map(l => (
            <li key={l.language} className={`rounded-full border px-2 py-0.5 ${l.language === rate.language ? 'border-gray-900 text-gray-900' : 'border-gray-200 text-gray-600'}`}>
              {capitalised(languageNameIn(l.language, locale))}: {l.approved && l.fromPrice !== null && l.currency ? (l.carried ? t('from {price} (carried over — check it)', { price: money(l.fromPrice, l.currency, locale) }) : t('from {price}', { price: money(l.fromPrice, l.currency, locale) })) : t('on request')}
            </li>
          ))}
        </ul>
      )}
      {rate.saved && (
        <div className={`text-sm rounded-md border p-3 ${rate.status === 'changed' ? 'border-amber-300 bg-amber-50' : 'border-gray-200'}`}>
          <p className="font-medium text-gray-900">
            {rate.saved.approvedAt ? t('On the website since {date}', { date: new Date(rate.saved.approvedAt).toLocaleDateString(language === 'en' ? undefined : locale) }) : t('On the website')}{rate.saved.approverName ? t(', approved by {name}', { name: rate.saved.approverName }) : ''}
          </p>
          {rate.status === 'changed' && rate.saved.carried && <p className="text-amber-800 flex items-center gap-1"><AlertTriangle className="h-4 w-4" />{t('Carried over from the single price of before, which was worked out with an English-speaking guide. Check it against the {language} guide’s price below and publish that.', { language: guide })}</p>}
          {rate.status === 'changed' && !rate.saved.carried && <p className="text-amber-800 flex items-center gap-1"><AlertTriangle className="h-4 w-4" />{t('Your rates now give a different price. The website keeps the approved one until you publish the new one.')}</p>}
          {rate.status === 'in_step' && <p className="text-gray-500">{t('In step with your rates.')}</p>}
          <BandList bands={rate.saved.bands} currency={rate.saved.currency} />
        </div>
      )}
      {rate.status !== 'in_step' && (
        <div className="text-sm">
          <p className="font-medium text-gray-900">{rate.saved ? t('New price from your rates') : t('Price from your rates')} · {t('{language} guide', { language: guide })}{p.tierLabel ? ` · ${t(p.tierLabel)}` : ''}{p.range ? ` · ${t('{range} travellers', { range: `${p.range.min}\u2013${p.range.max}` })}` : ''}</p>
          {p.reasons.length > 0
            ? <ul className="mt-1 text-amber-800 list-disc pl-5">{p.reasons.map(r => <li key={r}>{reasonSaid(r, rate.language, { t, locale })}</li>)}</ul>
            : <BandList bands={p.bands} currency={p.currency} />}
          {canManage && (
            <button onClick={approve} disabled={busy || !ready} className="mt-3 text-sm px-3 py-1.5 rounded-md bg-primary-500 text-white disabled:opacity-40">
              {busy ? t('Publishing…') : t('Publish the {language} price', { language: guide })}
            </button>
          )}
        </div>
      )}
    </section>
  )
}

function PartCard({ part, label, help, detail, canWrite, canManage, onDone }: {
  part: Part; label: string; help: string; detail: Detail; canWrite: boolean; canManage: boolean; onDone: () => void
}) {
  const { t } = useI18n()
  const drafts = detail.drafts.filter(d => d.content?.kind === part)
  const open = drafts.find(d => OPEN.includes(d.status) && !d.content.empty) ?? null
  const lastRejected = drafts.find(d => d.status === 'rejected') ?? null
  const [content, setContent] = useState<Content | null>(open?.content ?? null)
  const [instruction, setInstruction] = useState(lastRejected?.reviewer_note ?? '')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  useEffect(() => { setContent(open?.content ?? null) }, [open?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const live = part === 'overview' ? !!detail.narrative.overview : part === 'highlights' ? !!detail.narrative.highlights
    : part === 'days' ? detail.narrative.days.length > 0 : part === 'labels' ? Object.keys(detail.narrative.labels ?? {}).length > 0
    : !!detail.narrative.seo
  const stale = detail.narrative.stale.filter(s => s === part || (part === 'days' && s.startsWith('day ')))
  const dayTitles = useMemo(() => new Map((detail.facts?.days ?? []).map(d => [d.day, d.title ?? d.city ?? ''])), [detail.facts])
  const dirty = open && content && JSON.stringify(content) !== JSON.stringify(open.content)
  const failedEngine = drafts.find(d => d.status === 'failed_check' && d.content.empty)

  async function run(what: string, f: () => Promise<unknown>, ok: string) {
    setBusy(what)
    try { await f(); showToast('success', t(ok)); onDone() } catch (e) { showToast('error', t(e instanceof Error ? e.message : 'Failed')) } finally { setBusy(null) }
  }
  const draftWithAi = () => run('draft', () => call(`/api/publish/pages/${detail.page.id}/drafts`, { method: 'POST', body: JSON.stringify({ kind: part, language: detail.locale.language, instruction: instruction || null }) }), msg('Draft written — review it below'))
  const save = () => run('save', () => call(`/api/publish/drafts/${open!.id}`, { method: 'PATCH', body: JSON.stringify({ content }) }), msg('Edit saved and checked'))
  const approve = () => run('approve', () => call(`/api/publish/drafts/${open!.id}/approve`, { method: 'POST' }), msg('Approved — this text is now the published version'))
  const reject = () => run('reject', () => call(`/api/publish/drafts/${open!.id}/reject`, { method: 'POST', body: JSON.stringify({ note }) }), msg('Rejected — the note will guide the next draft'))

  const check = open?.check_result
  return (
    <section className="bg-white border border-gray-200 rounded-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-gray-100">
        <div>
          <h3 className="font-medium text-gray-900">{label}</h3>
          <p className="text-xs text-gray-500">{help}</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {live && <span className="px-2 py-1 rounded border bg-green-50 text-green-700 border-green-200">{t('On the page')}</span>}
          {stale.length > 0 && (part === 'labels'
            ? <span className="px-2 py-1 rounded border bg-amber-50 text-amber-800 border-amber-200" title={t('Wording in your records has no approved translation yet; the page shows it as written')}>{t('Some wording not translated')}</span>
            : <span className="px-2 py-1 rounded border bg-amber-50 text-amber-800 border-amber-200" title={t('The tour changed since this text was approved')}>{t('Hidden — out of date ({parts})', { parts: stale.map(s => s.startsWith('day ') ? t('day {day}', { day: s.slice(4) }) : t(STALE_PART[s] ?? s)).join(', ') })}</span>)}
          {open && <span className={`px-2 py-1 rounded border ${STATUS[open.status]?.tone ?? ''}`}>{part === 'labels' && open.status === 'failed_check' ? t('Changes a fact — fix before approving') : t(STATUS[open.status]?.label ?? open.status)}</span>}
        </div>
      </div>

      <div className="p-4 space-y-3">
        {failedEngine && !open && <p className="text-sm text-red-700">{t('The last draft could not be written:')} {(failedEngine.check_result?.notes ?? []).map(n => t(n)).join(' ') || t('no usable text came back.')}</p>}
        {open && content ? (
          <>
            <ContentEditor content={content} onChange={setContent} dayTitles={dayTitles} />
            {check && !check.ok && (part === 'labels' ? (
              <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md p-3">
                <p className="font-medium flex items-center gap-1"><AlertTriangle className="h-4 w-4" />{t('These translations change a fact — keep every number, price and date as in your records:')}</p>
                <ul className="mt-1 list-disc pl-5">{check.violations.map((v, i) => <li key={i}>{v.match}: {t(LABEL_RULE[v.rule] ?? v.rule)}</li>)}</ul>
              </div>
            ) : (
              <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md p-3">
                <p className="font-medium flex items-center gap-1"><AlertTriangle className="h-4 w-4" />{t('Remove these — facts come from your records, not from the text:')}</p>
                <ul className="mt-1 list-disc pl-5">{check.violations.map((v, i) => <li key={i}>{t('“{words}” is {what}', { words: v.match, what: t(RULE[v.rule] ?? v.rule) })}</li>)}</ul>
              </div>
            ))}
            {check && check.flags.length > 0 && (
              <p className="text-xs text-amber-800 flex items-start gap-1"><Flag className="h-3.5 w-3.5 mt-0.5" />{t('Claims to check before approving: {claims}', { claims: [...new Set(check.flags.map(f => f.match))].join(', ') })}</p>
            )}
            {(check?.notes ?? []).length > 0 && <p className="text-xs text-gray-500">{check!.notes!.map(n => t(n)).join(' ')}</p>}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {canWrite && <button onClick={save} disabled={!dirty || busy !== null} className="inline-flex items-center gap-1 text-sm px-3 py-1.5 rounded-md border border-gray-300 disabled:opacity-40"><Save className="h-4 w-4" />{t('Save and check')}</button>}
              {canManage && <button onClick={approve} disabled={!!dirty || open.status !== 'in_review' || busy !== null} className="inline-flex items-center gap-1 text-sm px-3 py-1.5 rounded-md bg-primary-500 text-white disabled:opacity-40" title={dirty ? t('Save your edit first') : undefined}><Check className="h-4 w-4" />{t('Approve and publish this text')}</button>}
              {canManage && (
                <span className="inline-flex flex-wrap items-center gap-1">
                  <input value={note} onChange={e => setNote(e.target.value)} placeholder={t('What should change?')} className="text-sm border border-gray-300 rounded-md px-2 py-1.5 w-full sm:w-56" />
                  <button onClick={reject} disabled={note.trim().length < 3 || busy !== null} className="inline-flex items-center gap-1 text-sm px-3 py-1.5 rounded-md border border-gray-300 disabled:opacity-40"><X className="h-4 w-4" />{t('Reject')}</button>
                </span>
              )}
            </div>
          </>
        ) : (
          <p className="text-sm text-gray-500">{part === 'labels'
            ? (live ? t('The approved translation is on the page.') : t('Not translated yet — the page shows the tour\'s wording as it is in your records.'))
            : (live ? t('The published text is on the page.') : t('No text yet — the page shows the tour\'s facts here.'))}</p>
        )}
        {canWrite && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
            <input value={instruction} onChange={e => setInstruction(e.target.value)} placeholder={t('Optional: guidance for the writer')} className="text-sm border border-gray-300 rounded-md px-2 py-1.5 flex-1 min-w-[200px]" />
            <button onClick={draftWithAi} disabled={busy !== null} className="inline-flex items-center gap-1 text-sm px-3 py-1.5 rounded-md border border-primary-500 text-primary-500 disabled:opacity-40">
              <Sparkles className="h-4 w-4" />{busy === 'draft' ? t('Writing…') : part === 'labels' ? (open || live ? t('Translate again') : t('Translate with AI')) : open || live ? t('Draft again') : t('Draft with AI')}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

/** The tour facts the website shows that no other screen records. Saved on
 *  the tour itself, so every page and document reads the same. */
function TourDetailsCard({ pageId, details, canManage, onDone }: { pageId: string; details: TourDetails; canManage: boolean; onDone: () => void }) {
  const { t, locale } = useI18n()
  const [meetingPoint, setMeetingPoint] = useState(details.meetingPoint ?? '')
  const [languages, setLanguages] = useState<string[]>(details.guideLanguages)
  const [hours, setHours] = useState(details.durationHours === null ? '' : String(details.durationHours))
  const [stops, setStops] = useState<Stop[]>(details.stops ?? [])
  const [busy, setBusy] = useState(false)
  const dayTour = details.stops !== null
  async function save() {
    setBusy(true)
    try {
      const body: Record<string, unknown> = { meetingPoint: meetingPoint.trim() || null, guideLanguages: languages }
      if (dayTour) {
        body.durationHours = hours.trim() ? Number(hours) : null
        body.stops = stops.filter(x => x.name.trim()).map(x => ({ time: x.time || null, name: x.name }))
      }
      const r = await call(`/api/publish/pages/${pageId}/details`, { method: 'PUT', body: JSON.stringify(body) })
      showToast(r.warning ? 'warning' : 'success', (r.warning && t(r.warning)) ?? t('Tour details saved — the website shows them now'))
      onDone()
    } catch (e) {
      showToast('error', t(e instanceof Error ? e.message : 'Could not save'))
    } finally {
      setBusy(false)
    }
  }
  const input = 'text-sm border border-gray-300 rounded-md px-3 py-2'
  return (
    <section className="bg-white border border-gray-200 rounded-lg p-4 space-y-4">
      <div>
        <h3 className="font-medium text-gray-900">{t('Tour details')}</h3>
        <p className="text-sm text-gray-500">{t('Shown in the key facts and the pickup section. Saved on the tour itself. Leave a field empty and the page simply does not mention it.')}</p>
      </div>
      <label className="block text-sm text-gray-700">{t('Meeting point')}
        <textarea value={meetingPoint} disabled={!canManage} onChange={e => setMeetingPoint(e.target.value)} rows={2} maxLength={500}
          placeholder={t('e.g. Your guide meets you in the hotel lobby.')} className={`mt-1 w-full ${input}`} />
      </label>
      <fieldset>
        <legend className="text-sm text-gray-700 mb-1">{t('Guide languages')}</legend>
        <div className="flex flex-wrap gap-2">
          {GUIDE_LANGUAGES.map(code => {
            const on = languages.includes(code)
            return (
              <button key={code} type="button" disabled={!canManage} aria-pressed={on}
                onClick={() => setLanguages(on ? languages.filter(l => l !== code) : [...languages, code])}
                className={`text-sm px-3 py-1 rounded-full border ${on ? 'bg-primary-500 border-primary-500 text-white' : 'border-gray-300 text-gray-700'}`}>
                {capitalised(languageNameIn(code, locale))}
              </button>
            )
          })}
        </div>
      </fieldset>
      {dayTour && (
        <>
          <label className="block text-sm text-gray-700">{t('Length in hours')}
            <input type="number" min={1} max={24} step={1} value={hours} disabled={!canManage} onChange={e => setHours(e.target.value)} className={`mt-1 block w-28 ${input}`} />
          </label>
          <div>
            <p className="text-sm text-gray-700">{t('Stops, with approximate times')}</p>
            <p className="text-xs text-gray-500 mb-2">{t("The page shows these as the day's timeline, marked as approximate. A stop without a time is shown without one.")}</p>
            <div className="space-y-2">
              {stops.map((x, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="time" value={x.time ?? ''} disabled={!canManage} aria-label={t('Stop {number} time', { number: i + 1 })}
                    onChange={e => setStops(stops.map((y, j) => j === i ? { ...y, time: e.target.value || null } : y))} className={`w-32 ${input}`} />
                  <input value={x.name} disabled={!canManage} maxLength={200} aria-label={t('Stop {number}', { number: i + 1 })} placeholder={t('e.g. Step Pyramid of Djoser')}
                    onChange={e => setStops(stops.map((y, j) => j === i ? { ...y, name: e.target.value } : y))} className={`flex-1 min-w-0 ${input}`} />
                  {canManage && <button type="button" onClick={() => setStops(stops.filter((_, j) => j !== i))} aria-label={t('Remove stop {number}', { number: i + 1 })} className="p-2 text-gray-400 hover:text-red-600"><X className="h-4 w-4" /></button>}
                </div>
              ))}
            </div>
            {canManage && stops.length < 20 && <button type="button" onClick={() => setStops([...stops, { time: null, name: '' }])} className="mt-2 text-sm text-primary-500">{t('+ Add a stop')}</button>}
          </div>
        </>
      )}
      {canManage && (
        <button type="button" onClick={save} disabled={busy} className="inline-flex items-center gap-1 text-sm px-3 py-1.5 rounded-md bg-primary-500 text-white disabled:opacity-40">
          <Save className="h-4 w-4" />{busy ? t('Saving…') : t('Save tour details')}
        </button>
      )}
    </section>
  )
}

/** The page's questions and answers in the language being edited. What a
 *  manager saves is what the page shows (and states to search engines). */
function FaqCard({ pageId, language, items, canManage, onDone }: { pageId: string; language: string; items: QA[]; canManage: boolean; onDone: () => void }) {
  const { t } = useI18n()
  const [list, setList] = useState<QA[]>(items)
  const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    try {
      const r = await call(`/api/publish/pages/${pageId}/faq`, { method: 'PUT', body: JSON.stringify({ language, items: list.filter(x => x.question.trim() || x.answer.trim()) }) })
      showToast(r.warning ? 'warning' : 'success', (r.warning && t(r.warning)) ?? t('Questions saved — the website shows them now'))
      onDone()
    } catch (e) {
      showToast('error', t(e instanceof Error ? e.message : 'Could not save'))
    } finally {
      setBusy(false)
    }
  }
  const input = 'w-full text-sm border border-gray-300 rounded-md px-3 py-2'
  return (
    <section className="bg-white border border-gray-200 rounded-lg p-4 space-y-3">
      <div>
        <h3 className="font-medium text-gray-900">{t('Questions and answers')} · {language.toUpperCase()}</h3>
        <p className="text-sm text-gray-500">{t("Shown as the page's FAQ in this language, word for word. No questions, no FAQ section.")}</p>
      </div>
      {list.map((x, i) => (
        <div key={i} className="border border-gray-200 rounded-md p-3 space-y-2">
          <div className="flex items-center gap-2">
            <input value={x.question} disabled={!canManage} maxLength={200} placeholder={t('Question')} aria-label={t('Question {number}', { number: i + 1 })}
              onChange={e => setList(list.map((y, j) => j === i ? { ...y, question: e.target.value } : y))} className={`${input} font-medium`} />
            {canManage && <button type="button" onClick={() => setList(list.filter((_, j) => j !== i))} aria-label={t('Remove question {number}', { number: i + 1 })} className="p-2 text-gray-400 hover:text-red-600"><X className="h-4 w-4" /></button>}
          </div>
          <textarea value={x.answer} disabled={!canManage} maxLength={2000} rows={2} placeholder={t('Answer')} aria-label={t('Answer {number}', { number: i + 1 })}
            onChange={e => setList(list.map((y, j) => j === i ? { ...y, answer: e.target.value } : y))} className={input} />
        </div>
      ))}
      {canManage && (
        <div className="flex items-center gap-3">
          {list.length < 12 && <button type="button" onClick={() => setList([...list, { question: '', answer: '' }])} className="text-sm text-primary-500">{t('+ Add a question')}</button>}
          <button type="button" onClick={save} disabled={busy} className="inline-flex items-center gap-1 text-sm px-3 py-1.5 rounded-md bg-primary-500 text-white disabled:opacity-40">
            <Save className="h-4 w-4" />{busy ? t('Saving…') : t('Save questions')}
          </button>
        </div>
      )}
    </section>
  )
}

export default function PublishPageReview({ params }: { params: Promise<{ id: string }> }) {
  const { t, language: uiLanguage, locale } = useI18n()
  const { id } = use(params)
  const search = useSearchParams()
  const { isAdmin, isManager, isViewer } = useRole()
  const canManage = isAdmin || isManager
  const canWrite = !isViewer
  const [lang, setLang] = useState(search.get('lang') ?? 'en')
  const [detail, setDetail] = useState<Detail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setDetail(await call(`/api/publish/pages/${id}?lang=${lang}`))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : msg('Could not load the page'))
    } finally {
      setLoading(false)
    }
  }, [id, lang])
  useEffect(() => { load() }, [load])

  async function togglePublished() {
    if (!detail) return
    try {
      const r = await call(`/api/publish/locales/${detail.locale.id}/publish`, { method: 'POST', body: JSON.stringify({ published: !detail.locale.is_published }) })
      showToast(r.warning ? 'warning' : 'success', (r.warning && t(r.warning)) ?? (r.published ? t('Published') : t('Unpublished')))
      load()
    } catch (e) {
      showToast('error', t(e instanceof Error ? e.message : 'Failed'))
    }
  }

  if (loading && !detail) return <div className="flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" /></div>
  if (error && !detail) return <div className="p-6"><Link href="/publish" className="text-sm text-primary-500">{t('← Publish')}</Link><p className="mt-4 text-sm text-red-700">{t(error)}</p></div>
  if (!detail) return null

  const f = detail.facts
  return (
    <div className="p-6 space-y-5 max-w-4xl">
      <Link href="/publish" className="inline-flex items-center gap-1 text-sm text-primary-500"><ArrowLeft className="h-4 w-4" />{t('Publish')}</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{detail.page.tourName}</h1>
          <p className="text-sm text-gray-500 flex items-center gap-1"><Globe className="h-4 w-4" />/{detail.locale.language}/tours/{detail.locale.slug}</p>
        </div>
        <div className="flex items-center gap-1 border border-gray-200 rounded-md p-0.5">
          {detail.page.languages.map(l => (
            <button key={l} onClick={() => setLang(l)} className={`text-sm px-3 py-1 rounded ${l === lang ? 'bg-primary-500 text-white' : 'text-gray-600'}`}>{l.toUpperCase()}</button>
          ))}
        </div>
      </div>

      <section className="bg-white border border-gray-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">
          <p className="font-medium text-gray-900">{detail.locale.is_published ? t('Published in this language') : t('Not published in this language')}</p>
          {f && !f.publishable.ok
            ? <ul className="mt-1 text-amber-800 list-disc pl-5">{f.publishable.reasons.map(r => <li key={r}>{reasonSaid(r, lang, { t, locale })}</li>)}</ul>
            : <p className="text-gray-500">{t('Facts and terms come straight from your records; the price is the public price you published.')}</p>}
        </div>
        {canManage && (
          <button onClick={togglePublished} disabled={!detail.locale.is_published && !!f && !f.publishable.ok}
            className={`text-sm px-3 py-1.5 rounded-md disabled:opacity-40 ${detail.locale.is_published ? 'border border-gray-300' : 'bg-primary-500 text-white'}`}>
            {detail.locale.is_published ? t('Unpublish') : t('Publish this page')}
          </button>
        )}
      </section>

      {detail.rate && <PublicPriceCard pageId={detail.page.id} rate={detail.rate} canManage={canManage} onDone={load} />}

      {detail.details && <TourDetailsCard key={`details-${detail.page.id}`} pageId={detail.page.id} details={detail.details} canManage={canManage} onDone={load} />}
      {detail.details && <FaqCard key={`faq-${lang}`} pageId={detail.page.id} language={lang} items={detail.details.faq[lang] ?? []} canManage={canManage} onDone={load} />}

      {!isWrittenLanguage(lang) && (
        <section className="bg-white border border-gray-200 rounded-lg p-4 text-sm text-gray-600">
          {t('Autoura does not write {language} text yet. The {language} page carries the tour’s facts, its {language}-guide price and your questions and answers; a website that reads your data feed supplies its own text.', { language: languageNameIn(lang, locale) })}
        </section>
      )}

      {isWrittenLanguage(lang) && PARTS.filter(p => p.part !== 'labels' || lang !== 'en').map(p => (
        <PartCard key={`${p.part}-${lang}`} {...p} label={p.part === 'labels' ? t('Tour wording in {language}', { language: languageNameIn(lang, locale) }) : t(p.label)} help={t(p.help)}
          detail={detail} canWrite={canWrite} canManage={canManage} onDone={load} />
      ))}

      <section className="bg-white border border-gray-200 rounded-lg p-4">
        <h3 className="font-medium text-gray-900 flex items-center gap-1"><History className="h-4 w-4" />{t('Published versions')}</h3>
        {detail.versions.length === 0 ? <p className="mt-2 text-sm text-gray-500">{t('None yet.')}</p> : (
          <ul className="mt-2 text-sm divide-y divide-gray-100">
            {detail.versions.map(v => (
              <li key={v.id} className="py-1.5 flex justify-between gap-3">
                <span>{v.id === detail.locale.current_version_id ? t('Version {number} · current', { number: v.version_no }) : t('Version {number}', { number: v.version_no })}</span>
                <span className="text-gray-500">{v.reason === 'approved_draft' ? t('approved by {name}', { name: v.approver_name ?? t('a team member') }) : t(VERSION_REASON[v.reason] ?? v.reason.replace('_', ' '))} · {new Date(v.approved_at).toLocaleString(uiLanguage === 'en' ? undefined : locale)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
