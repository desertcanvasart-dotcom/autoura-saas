'use client'

// One trip request: what they asked, the latest messages and quotes, and the
// few things staff decide. Replying and quoting open the existing screens.

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { X, Reply, Calculator, Loader2 } from 'lucide-react'
import AssigneeSelect from '@/components/AssigneeSelect'
import RequestCard from '@/components/inbox/RequestCard'
import LoadError from '@/components/LoadError'
import { showToast } from '@/app/contexts/ToastContext'
import { useVocabulary } from '@/hooks/useVocabulary'
import { SUPPORTED_CURRENCIES } from '@/lib/currency'
import { formatMoney } from '@/lib/currency-totals'
import { closedReason, NOT_ENQUIRY, STAGE_LABEL, type BookingFacts, type BriefFacts, type EnquiryFacts, type ItineraryFacts, type PlanFacts, type QuoteFacts } from '@/lib/sales/stage'
import { readVariantChoices, variantName } from '@/lib/quotes/variant-choices'
import { SOURCE_LABEL, type SalesCard } from '@/lib/sales/board'

/** " (Spanish guide)" after another version's number. */
const versionOf = (q: QuoteFacts) => {
  const choices = readVariantChoices(q.variant_choices)
  return choices ? ` (${variantName(choices)})` : ''
}

interface Detail {
  card: SalesCard
  enquiry: EnquiryFacts | null
  brief: BriefFacts | null
  quotes: QuoteFacts[]
  booking: BookingFacts | null
  itinerary: ItineraryFacts | null
  plan: PlanFacts | null
  messages: Array<{ id: string; channel: string; direction: string; subject: string | null; content: string | null; message_at: string; status: string | null }>
  history: Array<{ id: string; event: string; detail: Record<string, unknown>; at: string; by: string | null }>
}

const PLAN_STATUS: Record<string, string> = {
  draft: 'Not sent', sent: 'Sent, no answer yet', changes: 'Wants changes', agreed: 'Agreed', priced: 'Priced',
}

const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const button = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50'
const primary = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50'
const field = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-gray-200 pt-4">
      <h3 className="text-sm font-semibold text-gray-900 mb-2">{title}</h3>
      {children}
    </section>
  )
}

export default function CasePanel({ id, currency, onClose, onChanged }: { id: string; currency: string; onClose: () => void; onChanged: () => void }) {
  const { items: reasons, labelFor } = useVocabulary('lost_reason')
  const [detail, setDetail] = useState<Detail | null>(null)
  const [error, setError] = useState(false)
  const [form, setForm] = useState<'quoted' | 'lost' | 'not_enquiry' | null>(null)
  const [saving, setSaving] = useState(false)
  const [amount, setAmount] = useState('')
  const [money, setMoney] = useState(currency)
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')

  const load = useCallback(async () => {
    setError(false)
    try {
      const json = await (await fetch(`/api/sales-board/${id}`)).json()
      if (!json.success) throw new Error(json.error)
      setDetail(json.data)
    } catch { setError(true) }
  }, [id])
  useEffect(() => { load() }, [load])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const act = async (body: Record<string, unknown>, done: string) => {
    setSaving(true)
    try {
      const res = await fetch(`/api/sales-board/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const json = await res.json().catch(() => ({}))
      if (!json.success) {
        showToast('error', json.error || 'Could not save the change')
        if (res.status === 409) { load(); onChanged() }
        return
      }
      showToast('success', done)
      setForm(null)
      onChanged()
      await load()
    } catch {
      showToast('error', 'Could not save the change')
    } finally {
      setSaving(false)
    }
  }

  const card = detail?.card
  const closed = card?.stage === 'lost' || card?.stage === 'not_enquiry'
  const ask = detail?.enquiry
  const told = (h: Detail['history'][number]): string => {
    const d = h.detail ?? {}
    const said = closedReason(h.event === 'reopened' ? d.was : h.event, d.reason, labelFor)
    const why = said ? `${said}${d.note ? ` (${String(d.note)})` : ''}` : ''
    switch (h.event) {
      case 'lost': return `Closed as lost: ${why}`
      case 'not_enquiry': return `Closed as not an enquiry${why ? `: ${why}` : ''}`
      case 'reopened': return `Reopened${why ? `. It was ${d.was === 'not_enquiry' ? 'not an enquiry' : 'lost'}: ${why}` : ''}`
      case 'assigned': return d.to ? 'Person responsible changed' : 'Person responsible removed'
      case 'quoted_by_message': return `Quoted ${formatMoney(d.amount, d.currency)} by message`
      default: return h.event
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex justify-end bg-black/40" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-label={card ? `Trip request from ${card.name}` : 'Trip request'} className="bg-white w-full max-w-lg h-full shadow-2xl flex flex-col">
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-gray-200">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-gray-900 break-words">{card?.name ?? 'Trip request'}</h2>
            {card && <p className="text-sm text-gray-500">{STAGE_LABEL[card.stage]} · {SOURCE_LABEL[card.source] ?? card.source} · asked {when(card.openedAt)}</p>}
          </div>
          <button type="button" autoFocus onClick={onClose} aria-label="Close" className="p-1.5 rounded hover:bg-gray-100 text-gray-500"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {error ? <LoadError what="this request" onRetry={load} /> : !detail || !card ? (
            <p className="py-10 text-center text-gray-500" role="status"><Loader2 className="w-5 h-5 animate-spin inline" aria-hidden /> <span className="text-sm">Loading…</span></p>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {card.conversationId && <Link href={`/inbox?id=${card.conversationId}`} className={primary}><Reply className="w-4 h-4" aria-hidden /> Reply</Link>}
                {!card.bookingId && (
                  <Link href={card.enquiryId ? `/pricing-grid?enquiry=${card.enquiryId}` : `/pricing-grid?clientId=${card.clientId}`} className={button}>
                    <Calculator className="w-4 h-4" aria-hidden /> {ask?.tour ? 'Quote this tour' : 'Quote this request'}
                  </Link>
                )}
                <Link href={`/clients/${card.clientId}`} className={button}>Client</Link>
                {card.bookingId && <Link href={`/bookings/${card.bookingId}`} className={button}>Booking</Link>}
              </div>

              {card.quoteMark === 'declined' && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
                  <p>The customer said “Not for me”{card.declineReason ? <>: <q>{card.declineReason}</q></> : ' and gave no reason'}.</p>
                  <p className="mt-1">Send a changed quote, or <button type="button" className="underline font-medium" onClick={() => setForm('lost')}>close it as lost</button>.</p>
                </div>
              )}
              {closed && (
                <div className="p-3 rounded-lg bg-gray-50 border border-gray-200 text-sm text-gray-700 flex items-center justify-between gap-3">
                  <span>{card.stage === 'lost' ? <>Lost: {labelFor(card.lostReason)}{card.lostNote && `. ${card.lostNote}`}</> : ['Not an enquiry', closedReason('not_enquiry', card.lostReason, labelFor)].filter(Boolean).join(': ')}</span>
                  <button type="button" disabled={saving} onClick={() => act({ action: 'reopen' }, 'Request reopened')} className={button}>Reopen</button>
                </div>
              )}

              <dl className="grid grid-cols-[7rem_1fr] gap-y-1.5 text-sm">
                {card.trip && <><dt className="text-gray-500">Trip</dt><dd className="text-gray-900">{card.trip}</dd></>}
                {card.dates && <><dt className="text-gray-500">Dates</dt><dd className="text-gray-900">{card.dates}</dd></>}
                {card.travellers && <><dt className="text-gray-500">Travellers</dt><dd className="text-gray-900">{card.travellers}{ask?.children ? ` (${ask.children} children)` : ''}</dd></>}
                {card.value && <><dt className="text-gray-500">Value</dt><dd className="text-gray-900 tabular-nums">{formatMoney(card.value.amount, card.value.currency)}</dd></>}
              </dl>

              <RequestCard request={id} conversation={card.conversationId} startOpen />

              <AssigneeSelect value={card.assignedTo} endpoint={`/api/sales-board/${id}`} onSaved={() => { onChanged(); load() }} />

              {!closed && !card.bookingId && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" aria-expanded={form === 'quoted'} onClick={() => setForm(f => (f === 'quoted' ? null : 'quoted'))} className={button}>Quoted by message</button>
                    <button type="button" aria-expanded={form === 'lost'} onClick={() => setForm(f => (f === 'lost' ? null : 'lost'))} className={button}>Lost</button>
                    <button type="button" aria-expanded={form === 'not_enquiry'} onClick={() => setForm(f => (f === 'not_enquiry' ? null : 'not_enquiry'))} className={button}>Not an enquiry</button>
                  </div>
                  {form === 'not_enquiry' && (
                    <div role="group" aria-label="What was it?" className="p-3 bg-gray-50 rounded-lg">
                      <p className="text-sm text-gray-600 mb-2">What was it? It leaves the board and the figures.</p>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(NOT_ENQUIRY).map(([kind, label]) => (
                          <button key={kind} type="button" disabled={saving} onClick={() => act({ action: 'not_enquiry', kind }, 'Moved to Not an enquiry')} className={`${button} bg-white`}>{label}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {form === 'quoted' && (
                    <form className="p-3 bg-gray-50 rounded-lg space-y-2" onSubmit={e => { e.preventDefault(); act({ action: 'quoted', amount, currency: money }, 'Moved to Quoted') }}>
                      <p className="text-sm text-gray-600">The total price you gave by WhatsApp, email or phone.</p>
                      <div className="flex gap-2">
                        <input aria-label="Total price" autoFocus required type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="Total price" className={field} value={amount} onChange={e => setAmount(e.target.value)} />
                        <select aria-label="Currency" className={`${field} max-w-[6rem]`} value={money} onChange={e => setMoney(e.target.value)}>
                          {SUPPORTED_CURRENCIES.map(c => <option key={c}>{c}</option>)}
                        </select>
                        <button type="submit" disabled={saving} className={primary}>Save</button>
                      </div>
                    </form>
                  )}
                  {form === 'lost' && (
                    <form className="p-3 bg-gray-50 rounded-lg space-y-2" onSubmit={e => { e.preventDefault(); act({ action: 'lost', reason, note }, 'Closed as lost') }}>
                      <select aria-label="Why was it lost?" autoFocus required className={field} value={reason} onChange={e => setReason(e.target.value)}>
                        <option value="">Why was it lost?</option>
                        {reasons.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
                      </select>
                      <input aria-label="Note" maxLength={500} placeholder="Note (optional)" className={field} value={note} onChange={e => setNote(e.target.value)} />
                      <button type="submit" disabled={saving} className={primary}>Close as lost</button>
                      <p className="text-xs text-gray-500">If they write again, a new request opens. This one stays closed.</p>
                    </form>
                  )}
                </div>
              )}

              {(ask?.message || detail.brief?.summary) && (
                <Section title="What they asked">
                  <p className="text-sm text-gray-800 whitespace-pre-wrap break-words">{ask?.message || detail.brief?.summary}</p>
                </Section>
              )}

              {detail.plan && (
                <Section title="Trip plan">
                  <p className="text-sm flex items-baseline justify-between gap-3">
                    <Link href={`/trip-plans/${detail.plan.id}`} className="text-primary-700 hover:underline">{detail.plan.name || 'Trip plan'}</Link>
                    <span className="text-gray-500">
                      {PLAN_STATUS[detail.plan.status] ?? detail.plan.status}
                      {detail.plan.options > 1 ? ` · ${detail.plan.options} options` : ''}
                      {detail.plan.sent_at ? ` · sent ${when(detail.plan.sent_at)}` : ''}
                    </span>
                  </p>
                </Section>
              )}

              {detail.quotes.length > 0 && (
                <Section title="Quotes">
                  <ul className="space-y-1.5 text-sm">
                    {detail.quotes.map(q => (
                      <li key={q.id} className="flex items-baseline justify-between gap-3">
                        <Link href={`/quotes/b2c/${q.id}`} className="text-primary-700 hover:underline">{q.number || 'Quote'}{versionOf(q)}</Link>
                        <span className="text-gray-500 capitalize">{q.status}{q.viewed_at && ` · opened ${when(q.viewed_at)}`}</span>
                        <span className="tabular-nums text-gray-900">{formatMoney(q.total, q.currency)}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              <Section title="Latest messages">
                {detail.messages.length === 0 ? <p className="text-sm text-gray-500">No messages in Autoura yet.</p> : (
                  <ul className="space-y-2">
                    {detail.messages.map(m => (
                      <li key={`${m.channel}-${m.id}`} className={`p-2.5 rounded-lg text-sm ${m.direction === 'outbound' ? 'bg-primary-50 ml-6' : 'bg-gray-100 mr-6'}`}>
                        <p className="text-xs text-gray-500 mb-0.5">{m.direction === 'outbound' ? 'We wrote' : 'They wrote'} · {when(m.message_at)}{m.status === 'failed' && ' · not delivered'}</p>
                        {m.subject && <p className="font-medium text-gray-900">{m.subject}</p>}
                        <p className="text-gray-800 whitespace-pre-wrap break-words line-clamp-6">{m.content || '(attachment)'}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>

              {detail.history.length > 0 && (
                <Section title="History">
                  <ul className="space-y-1 text-sm text-gray-700">
                    {detail.history.map(h => <li key={h.id}>{told(h)} <span className="text-xs text-gray-500">{when(h.at)} · {h.by ?? 'by itself'}</span></li>)}
                  </ul>
                </Section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
