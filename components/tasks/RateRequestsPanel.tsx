'use client'

// ============================================
// RATE REQUESTS on an itinerary's Accommodation, Transportation or Guides task
// ============================================
// docs/plans/AGENT-RATE-REQUESTS.md, stage A, and for transport and guides
// docs/plans/RATE-REQUESTS-TRANSPORT-GUIDES.md (one row per supplier with all
// its lines; a supplier with only a phone is asked on WhatsApp by a person,
// from their own phone). "Ask for rates" lists the
// trip's hotel and cruise stays with each one's supplier; a person ticks
// them (and up to three alternatives of the same city and tier), checks the
// dates, guests and rooms, and sends. Below: every request sent for this
// trip, its status and the supplier's matched replies.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { previewBeforeSend } from '@/lib/email/show-preview'
import Link from 'next/link'
import { Loader2, Mail, Send, ChevronDown, ChevronUp, AlertTriangle, Bell, Check, X, Copy, MessageCircle } from 'lucide-react'
import {
  buildEmail, buildWhatsApp, detailsProblem, isServiceKind, nightsBetween, longDate, serviceList, waNumber, STATUS_LABEL,
  type EmailTemplate, type RateRequestDetails, type RateRequestKind, type RateRequestStatus, type RateRow, type RateTarget, type Sender,
} from '@/lib/rate-requests/core'

interface Row extends RateRow { alternatives: RateTarget[] }

interface SentRequest {
  id: string
  row_key: string
  kind: RateRequestKind
  supplier_name: string
  channel?: 'email' | 'whatsapp'
  recipient_email: string | null
  recipient_phone?: string | null
  reference: string
  details: RateRequestDetails
  subject: string
  body: string
  status: RateRequestStatus
  is_alternative: boolean
  sent_at: string
  reply_due_at: string
  reminded_at: string | null
  answered_at: string | null
  replies: Array<{ message_id: string; from: string; subject: string | null; snippet: string; received_at: string; matched_by: string }>
  /** An AI agent's short reading of the answers. */
  agent_summary: { availability?: string; price?: string; hold_until?: string; cancellation?: string; note?: string; agent_name?: string } | null
  /** What we wrote back. */
  messages: Array<{ body: string; sent_at: string }> | null
  rates_saved_at: string | null
}

interface PanelData {
  itinerary: { id: string; code: string | null; start_date: string | null }
  rows: Row[]
  kinds?: RateRequestKind[]
  templates: Partial<Record<RateRequestKind, EmailTemplate>>
  sender: Sender
  reply_to: string | null
  mailbox_connected: boolean
  max_alternatives: number
  requests: SentRequest[]
  waiting_approval: number
}

const AVAILABLE: Record<string, string> = { available: 'Available', partly: 'Partly available', not_available: 'Not available', unclear: 'Not clear if available' }

const STATUS_STYLE: Record<RateRequestStatus, string> = {
  sent: 'bg-blue-50 text-blue-700 border-blue-200',
  answered: 'bg-green-50 text-green-700 border-green-200',
  no_reply: 'bg-amber-50 text-amber-800 border-amber-200',
  declined: 'bg-red-50 text-red-700 border-red-200',
  cancelled: 'bg-gray-100 text-gray-600 border-gray-200',
}

const TEMPLATE_NAME: Record<RateRequestKind, string> = { hotel: 'Rate Request', cruise: 'Cruise Rate Request', transport: 'Transport Rate Request', guide: 'Guide Rate Request' }

function sendSummary(vias: Via[]): string {
  const e = vias.filter(v => v === 'email').length
  const w = vias.length - e
  return [
    e ? `${e} email${e === 1 ? '' : 's'} will go out now` : null,
    w ? `${w} to send on WhatsApp from your phone` : null,
  ].filter(Boolean).join(', ') + '.'
}

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''

/** The rows the person ticked: the stay's own supplier and/or alternatives. */
type Via = 'email' | 'whatsapp'
type Picks = Record<string, { own: boolean; via: Via; alts: string[]; details: RateRequestDetails; open: boolean; preview: boolean }>

const KIND_ICON: Record<RateRequestKind, string> = { hotel: '🏨 ', cruise: '🛳 ', transport: '🚐 ', guide: '🧑‍🏫 ' }

/** How a supplier can be asked: by email when there is one; transport and guides on WhatsApp when there is only a phone. */
function reachOf(kind: RateRequestKind, t: RateTarget | null | undefined): Via | null {
  if (!t) return null
  if (t.email) return 'email'
  return isServiceKind(kind) && waNumber(t.phone) ? 'whatsapp' : null
}

/** What was sent on WhatsApp and still has to go from the person's phone. */
interface ToWhatsApp { id: string; supplier: string; text: string; wa: string }

export default function RateRequestsPanel({ taskId }: { taskId: string }) {
  const [data, setData] = useState<PanelData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [picks, setPicks] = useState<Picks>({})
  const [sending, setSending] = useState(false)
  const [sendErrors, setSendErrors] = useState<string[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [whatsApps, setWhatsApps] = useState<ToWhatsApp[]>([])
  const [answering, setAnswering] = useState<{ id: string; text: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/tasks/${taskId}/rate-requests`)
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.error || 'Could not load rate requests')
      setData(json.data)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load rate requests')
    }
  }, [taskId])

  useEffect(() => { load() }, [load])

  const openAsk = () => {
    if (!data) return
    const waiting = new Set(data.requests.filter(r => r.status === 'sent').map(r => r.row_key))
    const next: Picks = {}
    for (const row of data.rows) {
      const via = reachOf(row.kind, row.target)
      next[row.key] = {
        // Ticked to start with when it can be sent and isn't already waiting for an answer.
        own: !!via && !waiting.has(row.key),
        via: via ?? 'email',
        alts: [],
        details: { ...row.details },
        open: false,
        preview: false,
      }
    }
    setPicks(next)
    setSendErrors([])
    setNotice(null)
    setAsking(true)
  }

  const setPick = (key: string, patch: Partial<Picks[string]>) => setPicks(p => ({ ...p, [key]: { ...p[key], ...patch } }))
  const setDetail = (key: string, patch: Partial<RateRequestDetails>) =>
    setPicks(p => {
      const d = { ...p[key].details, ...patch }
      d.nights = nightsBetween(d.check_in, d.check_out) ?? d.nights
      return { ...p, [key]: { ...p[key], details: d } }
    })

  const toSend = useMemo(() => {
    if (!data) return [] as Array<{ row: Row; target: RateTarget; via: Via }>
    const out: Array<{ row: Row; target: RateTarget; via: Via }> = []
    for (const row of data.rows) {
      const p = picks[row.key]
      if (!p) continue
      if (p.own && row.target && reachOf(row.kind, row.target)) out.push({ row, target: row.target, via: p.via })
      for (const id of p.alts) {
        const t = row.alternatives.find(a => a.rate_id === id)
        const via = reachOf(row.kind, t)
        if (t && via) out.push({ row, target: t, via })
      }
    }
    return out
  }, [data, picks])

  const problems = toSend
    .map(({ row, target }) => { const pr = detailsProblem(picks[row.key].details); return pr ? `${target.name}: ${pr}` : null })
    .filter((x): x is string => !!x)

  const send = async () => {
    if (!toSend.length || problems.length) return
    setSending(true)
    setSendErrors([])
    try {
      const res = await fetch(`/api/tasks/${taskId}/rate-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: toSend.map(({ row, target, via }) => ({ row_key: row.key, rate_table: target.rate_table, rate_id: target.rate_id, details: picks[row.key].details, channel: via })),
        }),
      })
      const json = await res.json()
      const failed = (json.results ?? []).filter((r: { ok: boolean }) => !r.ok) as Array<{ supplier?: string; error: string }>
      setSendErrors(failed.map(f => (f.supplier ? `${f.supplier}: ${f.error}` : f.error)))
      if (!json.results && json.error) setSendErrors([json.error])
      const phoned = (json.results ?? []).filter((r: { ok: boolean; channel?: string }) => r.ok && r.channel === 'whatsapp') as Array<{ id: string; supplier: string; text: string; wa: string }>
      if (phoned.length) setWhatsApps(w => [...phoned.map(x => ({ id: x.id, supplier: x.supplier, text: x.text, wa: x.wa })), ...w])
      if (json.sent > 0) {
        const emailed = json.sent - phoned.length
        setNotice([
          emailed ? `${emailed} rate request${emailed === 1 ? '' : 's'} sent by email.` : null,
          phoned.length ? `${phoned.length} to send on WhatsApp from your phone, below.` : null,
        ].filter(Boolean).join(' '))
        if (!failed.length) setAsking(false)
        await load()
      }
    } catch (e) {
      setSendErrors([e instanceof Error ? e.message : 'Sending failed'])
    } finally {
      setSending(false)
    }
  }

  const copyText = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setNotice('Copied: paste it in WhatsApp.') } catch { setNotice('It could not be copied: select the text instead.') }
  }

  const saveAnswer = async () => {
    if (!answering) return
    setBusy(`${answering.id}:answered`)
    try {
      const res = await fetch(`/api/rate-requests/${answering.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'answered', reply_text: answering.text }) })
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed')
      setAnswering(null)
      await load()
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Failed')
    } finally {
      setBusy(null)
    }
  }

  const act = async (req: SentRequest, action: 'remind' | 'answered' | 'declined' | 'cancelled') => {
    setBusy(`${req.id}:${action}`)
    try {
      if (action === 'remind' && !(await previewBeforeSend(`/api/rate-requests/${req.id}/remind`))) return
      const res = action === 'remind'
        ? await fetch(`/api/rate-requests/${req.id}/remind`, { method: 'POST' })
        : await fetch(`/api/rate-requests/${req.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: action }) })
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed')
      setNotice(action === 'remind' ? `Reminder sent to ${req.supplier_name}.` : null)
      await load()
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Failed')
    } finally {
      setBusy(null)
    }
  }

  if (error) {
    return <p className="text-xs text-red-600">{error}</p>
  }
  if (!data) {
    return <div className="flex items-center gap-2 text-xs text-gray-500"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading rate requests…</div>
  }

  const rowLabel = (key: string) => data.rows.find(r => r.key === key)?.label
  const kinds = data.kinds ?? ['hotel', 'cruise']
  const services = kinds.some(isServiceKind)
  const whom = kinds.includes('transport') ? 'transport companies' : kinds.includes('guide') ? 'guides' : 'hotels and cruises'

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-gray-700">Rate requests</p>
          <p className="text-xs text-gray-500">
            {services
              ? `Ask the ${whom} in this trip for their availability and rates, by email or on WhatsApp.`
              : 'Ask the hotels and cruises in this trip for their rate and availability by email.'}
          </p>
        </div>
        {!asking && (
          <button
            type="button"
            onClick={openAsk}
            disabled={data.rows.length === 0}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-sm font-medium text-primary-700 bg-white border border-primary-300 rounded-lg shadow-sm hover:bg-primary-50 disabled:opacity-50"
          >
            <Mail className="w-4 h-4" />
            Ask for rates
          </button>
        )}
      </div>

      {data.rows.length === 0 && (
        <p className="text-xs text-gray-500">{services ? `This trip has no ${kinds.includes('transport') ? 'transport' : 'guide'} lines yet.` : 'This trip has no priced hotel or cruise yet.'}</p>
      )}
      {notice && <p className="text-xs text-green-700">{notice}</p>}
      {whatsApps.length > 0 && (
        <div className="space-y-2">
          {whatsApps.map(w => (
            <div key={w.id} className="border border-green-200 bg-green-50/50 rounded-lg p-2.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-gray-900">Send to {w.supplier} on WhatsApp</p>
                <button type="button" onClick={() => setWhatsApps(x => x.filter(y => y.id !== w.id))} aria-label="Done" className="text-xs text-gray-500 hover:underline">Done</button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs text-gray-700 bg-white border border-gray-100 rounded p-2 max-h-40 overflow-y-auto">{w.text}</pre>
              <div className="flex flex-wrap gap-2">
                <a href={`https://wa.me/${w.wa}?text=${encodeURIComponent(w.text)}`} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-white bg-green-700 rounded-lg hover:bg-green-800">
                  <MessageCircle className="h-3.5 w-3.5" /> Open WhatsApp
                </a>
                <button type="button" onClick={() => void copyText(w.text)} className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50">
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {data.waiting_approval > 0 && (
        <p className="text-xs text-amber-800">
          {data.waiting_approval === 1 ? '1 email from your AI agent waits' : `${data.waiting_approval} emails from your AI agent wait`} for approval. <Link href="/settings/approvals" className="font-medium underline">Open Approvals</Link>
        </p>
      )}

      {asking && (
        <div className="border border-primary-200 rounded-lg bg-primary-50/30 p-3 space-y-3">
          {!data.mailbox_connected && (
            <p className="flex items-start gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              No mailbox is connected, so replies can&apos;t be matched here. They will reach {data.reply_to || 'your company email'}.
            </p>
          )}
          {data.rows.map(row => {
            const p = picks[row.key]
            if (!p) return null
            const waiting = data.requests.filter(r => r.row_key === row.key && r.status === 'sent')
            const t = row.target
            return (
              <div key={row.key} className="bg-white border border-gray-200 rounded-lg p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={p.own}
                    disabled={!reachOf(row.kind, t)}
                    onChange={e => setPick(row.key, { own: e.target.checked })}
                    aria-label={`Ask ${t?.name ?? row.label}`}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900">
                      {KIND_ICON[row.kind]}{t?.name ?? row.label}
                    </p>
                    {p.details.services ? (
                      <ul className="text-xs text-gray-600">
                        {p.details.services.map((x, i) => <li key={i} className="break-words">{serviceList([x])}</li>)}
                      </ul>
                    ) : (
                      <p className="text-xs text-gray-500">
                        {[row.city, `${longDate(p.details.check_in)} → ${longDate(p.details.check_out)}`, p.details.nights ? `${p.details.nights} night${p.details.nights === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {t?.email && t.phone && isServiceKind(row.kind) && waNumber(t.phone) ? (
                      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
                        <label className="inline-flex items-center gap-1"><input type="radio" name={`via-${row.key}`} checked={p.via === 'email'} onChange={() => setPick(row.key, { via: 'email' })} />Email {t.email}</label>
                        <label className="inline-flex items-center gap-1"><input type="radio" name={`via-${row.key}`} checked={p.via === 'whatsapp'} onChange={() => setPick(row.key, { via: 'whatsapp' })} />WhatsApp {t.phone}</label>
                      </div>
                    ) : t?.email ? (
                      <p className="text-xs text-gray-500">To {t.email}</p>
                    ) : t && reachOf(row.kind, t) === 'whatsapp' ? (
                      <p className="text-xs text-gray-500">On WhatsApp, {t.phone} · you send it from your phone</p>
                    ) : t ? (
                      <p className="text-xs text-gray-400">No email{isServiceKind(row.kind) ? ' or phone' : ''} on file · <Link href={t.edit_link} className="text-primary-600 hover:underline">Add {isServiceKind(row.kind) ? 'one' : 'an email'}</Link></p>
                    ) : isServiceKind(row.kind) ? (
                      <p className="text-xs text-gray-400">No supplier chosen for these lines. Choose one on the trip first.</p>
                    ) : (
                      <p className="text-xs text-gray-400">Not priced from your rates, so there is no supplier on file to ask.</p>
                    )}
                    {waiting.length > 0 && (
                      <p className="text-xs text-blue-700">Already asked: {waiting.map(w => w.supplier_name).join(', ')}, waiting for an answer</p>
                    )}
                  </div>
                  {(t || !isServiceKind(row.kind)) && (
                    <button type="button" onClick={() => setPick(row.key, { open: !p.open })} className="shrink-0 text-xs text-primary-600 hover:underline inline-flex items-center gap-0.5">
                      {p.open ? 'Less' : 'Details'}{p.open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                  )}
                </div>

                {p.open && isServiceKind(row.kind) && (
                  <div className="pl-6 grid grid-cols-1 sm:grid-cols-[6rem_1fr] gap-2">
                    <label className="text-xs text-gray-600">Guests
                      <input type="number" min={1} value={p.details.guests ?? ''} onChange={e => setDetail(row.key, { guests: Number(e.target.value) || null })} className="mt-0.5 !w-24 px-2 py-1 text-sm border border-gray-200 rounded" />
                    </label>
                    <label className="text-xs text-gray-600">{row.kind === 'guide' ? 'Language' : 'Vehicle'}
                      <input type="text" value={p.details.room_details} onChange={e => setDetail(row.key, { room_details: e.target.value })} placeholder={row.kind === 'guide' ? 'English' : 'Minivan for 6 with luggage'} className="mt-0.5 w-full px-2 py-1 text-sm border border-gray-200 rounded" />
                    </label>
                  </div>
                )}
                {p.open && (
                  <div className="pl-6 space-y-2">
                    {!isServiceKind(row.kind) && <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <label className="text-xs text-gray-600">{row.kind === 'cruise' ? 'Embarkation' : 'Check-in'}
                        <input type="date" value={p.details.check_in ?? ''} onChange={e => setDetail(row.key, { check_in: e.target.value || null })} className="mt-0.5 w-full px-2 py-1 text-sm border border-gray-200 rounded" />
                      </label>
                      <label className="text-xs text-gray-600">{row.kind === 'cruise' ? 'Disembarkation' : 'Check-out'}
                        <input type="date" value={p.details.check_out ?? ''} onChange={e => setDetail(row.key, { check_out: e.target.value || null })} className="mt-0.5 w-full px-2 py-1 text-sm border border-gray-200 rounded" />
                      </label>
                      <label className="text-xs text-gray-600">Guests
                        <input type="number" min={1} value={p.details.guests ?? ''} onChange={e => setDetail(row.key, { guests: Number(e.target.value) || null })} className="mt-0.5 w-full px-2 py-1 text-sm border border-gray-200 rounded" />
                      </label>
                      {row.kind === 'hotel' && (
                        <label className="text-xs text-gray-600">Meal plan
                          <input type="text" value={p.details.meal_plan} onChange={e => setDetail(row.key, { meal_plan: e.target.value })} placeholder="Bed and breakfast" className="mt-0.5 w-full px-2 py-1 text-sm border border-gray-200 rounded" />
                        </label>
                      )}
                    </div>
                    <label className="block text-xs text-gray-600">{row.kind === 'cruise' ? 'Cabins' : 'Rooms'}
                      <input type="text" value={p.details.room_details} onChange={e => setDetail(row.key, { room_details: e.target.value })} className="mt-0.5 w-full px-2 py-1 text-sm border border-gray-200 rounded" />
                    </label>
                    </>}

                    {row.alternatives.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-gray-600">Also ask (same {row.kind === 'cruise' ? 'tier and length' : row.kind === 'transport' ? 'city' : row.kind === 'guide' ? `city${row.language ? ' and language' : ''}` : 'city and tier'}, up to {data.max_alternatives})</p>
                        <div className="mt-1 grid sm:grid-cols-2 gap-1">
                          {row.alternatives.map(a => {
                            const on = p.alts.includes(a.rate_id)
                            const full = !on && p.alts.length >= data.max_alternatives
                            const via = reachOf(row.kind, a)
                            return (
                              <label key={a.rate_id} className={`flex items-center gap-1.5 text-xs ${via ? 'text-gray-700' : 'text-gray-400'}`}>
                                <input
                                  type="checkbox"
                                  checked={on}
                                  disabled={!via || full}
                                  onChange={e => setPick(row.key, { alts: e.target.checked ? [...p.alts, a.rate_id] : p.alts.filter(x => x !== a.rate_id) })}
                                />
                                {a.name}{via === 'whatsapp' ? ' (WhatsApp)' : !via && (isServiceKind(row.kind) ? ' (no email or phone)' : ' (no email)')}
                              </label>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    <button type="button" onClick={() => setPick(row.key, { preview: !p.preview })} className="text-xs text-primary-600 hover:underline">
                      {p.preview ? 'Hide the message' : 'See the message'}
                    </button>
                    {p.preview && data.templates[row.kind] && (() => {
                      const template = data.templates[row.kind]!
                      const whatsapp = p.via === 'whatsapp' && reachOf(row.kind, t) !== null
                      const email = whatsapp
                        ? { subject: 'On WhatsApp', body: buildWhatsApp(template, t?.name ?? row.label, p.details, data.sender, 'RQ-·····') }
                        : buildEmail(template, t?.name ?? row.label, p.details, data.sender, 'RQ-·····')
                      return (
                        <div className="border border-gray-200 rounded bg-gray-50 p-2 text-xs text-gray-700">
                          <p className="font-medium">{email.subject}</p>
                          <pre className="mt-1 whitespace-pre-wrap font-sans">{email.body}</pre>
                          {template.source === 'default' && (
                            <p className="mt-1 text-gray-400">Autoura&apos;s wording. To use your own, add a {TEMPLATE_NAME[row.kind]} template in Settings › Message templates.</p>
                          )}
                        </div>
                      )
                    })()}
                  </div>
                )}
              </div>
            )
          })}

          {problems.length > 0 && <ul className="text-xs text-red-600 list-disc pl-4">{problems.map(pr => <li key={pr}>{pr}</li>)}</ul>}
          {sendErrors.length > 0 && <ul className="text-xs text-red-600 list-disc pl-4">{sendErrors.map(pr => <li key={pr}>{pr}</li>)}</ul>}

          <div className="flex items-center justify-between gap-2 pt-1">
            <p className="text-xs text-gray-500">
              {toSend.length ? sendSummary(toSend.map(x => x.via)) : services ? 'Tick a supplier to ask.' : 'Tick a hotel or cruise to ask.'}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setAsking(false)} className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900">Cancel</button>
              <button
                type="button"
                onClick={send}
                disabled={sending || !toSend.length || problems.length > 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Send {toSend.length || ''}
              </button>
            </div>
          </div>
        </div>
      )}

      {data.requests.length > 0 && (
        <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg">
          {data.requests.map(r => (
            <li key={r.id} className="p-2.5 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-gray-900">{r.supplier_name}</span>
                {r.is_alternative && <span className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">alternative</span>}
                <span className={`text-[11px] px-1.5 py-0.5 rounded border ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                <span className="text-xs text-gray-400">{r.reference}</span>
              </div>
              <p className="text-xs text-gray-500">
                {[rowLabel(r.row_key) && rowLabel(r.row_key) !== r.supplier_name ? `For ${rowLabel(r.row_key)}` : null,
                  r.details?.services ? `${r.details.services.length} ${r.kind === 'guide' ? 'day' : 'line'}${r.details.services.length === 1 ? '' : 's'} from ${longDate(r.details.check_in)}` : `${longDate(r.details?.check_in)} → ${longDate(r.details?.check_out)}`,
                  r.channel === 'whatsapp' ? `on WhatsApp ${when(r.sent_at)} to ${r.recipient_phone ?? ''}` : `sent ${when(r.sent_at)} to ${r.recipient_email}`,
                  r.reminded_at ? `reminded ${when(r.reminded_at)}` : null,
                  r.status === 'sent' ? `answer due ${when(r.reply_due_at)}` : null].filter(Boolean).join(' · ')}
              </p>
              {r.replies?.length > 0 && (
                <div className="space-y-1">
                  {r.replies.map(rep => (
                    <div key={rep.message_id} className="text-xs bg-green-50/60 border border-green-100 rounded p-2">
                      <p className="text-gray-500">{when(rep.received_at)} · {rep.matched_by === 'by_hand' ? 'Noted by hand' : rep.from}</p>
                      <p className="text-gray-800">{rep.snippet || rep.subject}</p>
                      <div className="flex flex-wrap gap-3">
                        {rep.matched_by !== 'by_hand' && <Link href="/inbox" className="text-primary-600 hover:underline">Open in Inbox</Link>}
                        {!isServiceKind(r.kind) && rep.matched_by !== 'by_hand' && (
                          <Link href={`/rates/${r.kind}s/read-sheet?request=${r.id}&message=${encodeURIComponent(rep.message_id)}`} className="text-primary-600 hover:underline">Read into rates</Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {r.agent_summary && (
                <div className="text-xs border border-gray-200 rounded p-2 text-gray-800">
                  <p className="font-medium">{AVAILABLE[r.agent_summary.availability ?? ''] ?? 'Answered'}{r.agent_summary.price ? ` · ${r.agent_summary.price}` : ''}</p>
                  {r.agent_summary.hold_until && <p>Held until: {r.agent_summary.hold_until}</p>}
                  {r.agent_summary.cancellation && <p>Cancellation: {r.agent_summary.cancellation}</p>}
                  {r.agent_summary.note && <p>{r.agent_summary.note}</p>}
                  <p className="mt-0.5 text-gray-500">Read by {r.agent_summary.agent_name || 'your AI agent'} (AI). Check it against their email.</p>
                </div>
              )}
              {(r.messages ?? []).map(m => (
                <div key={m.sent_at} className="text-xs bg-gray-50 border border-gray-100 rounded p-2">
                  <p className="text-gray-500">{when(m.sent_at)} · We wrote</p>
                  <p className="text-gray-800 whitespace-pre-wrap">{m.body}</p>
                </div>
              ))}
              {r.rates_saved_at && <p className="text-xs text-green-700">Prices saved into your rates {when(r.rates_saved_at)}</p>}
              {(r.status === 'sent' || r.status === 'no_reply') && (
                <div className="flex flex-wrap gap-3 pt-0.5">
                  {r.channel !== 'whatsapp' && (
                    <button type="button" disabled={!!busy} onClick={() => act(r, 'remind')} className="inline-flex items-center gap-1 text-xs text-primary-600 hover:underline disabled:opacity-50">
                      {busy === `${r.id}:remind` ? <Loader2 className="h-3 w-3 animate-spin" /> : <Bell className="h-3 w-3" />} Remind
                    </button>
                  )}
                  {r.channel === 'whatsapp' && (
                    <button type="button" onClick={() => void copyText(r.body)} className="inline-flex items-center gap-1 text-xs text-primary-600 hover:underline">
                      <Copy className="h-3 w-3" /> Copy the message
                    </button>
                  )}
                  <button type="button" disabled={!!busy} onClick={() => (r.channel === 'whatsapp' ? setAnswering({ id: r.id, text: '' }) : act(r, 'answered'))} className="inline-flex items-center gap-1 text-xs text-gray-600 hover:underline disabled:opacity-50">
                    <Check className="h-3 w-3" /> They answered
                  </button>
                  <button type="button" disabled={!!busy} onClick={() => act(r, 'declined')} className="inline-flex items-center gap-1 text-xs text-gray-600 hover:underline disabled:opacity-50">
                    <X className="h-3 w-3" /> Declined
                  </button>
                  <button type="button" disabled={!!busy} onClick={() => act(r, 'cancelled')} className="text-xs text-gray-400 hover:underline disabled:opacity-50">
                    Cancel
                  </button>
                </div>
              )}
              {answering?.id === r.id && (
                <div className="space-y-1.5 pt-1">
                  <label className="block text-xs text-gray-600">What they said (paste their answer)
                    <textarea value={answering.text} onChange={e => setAnswering({ id: r.id, text: e.target.value })} rows={3} className="mt-0.5 w-full px-2 py-1 text-sm border border-gray-200 rounded" />
                  </label>
                  <div className="flex gap-2">
                    <button type="button" disabled={!!busy} onClick={() => void saveAnswer()} className="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded-lg disabled:opacity-50">Save answer</button>
                    <button type="button" onClick={() => setAnswering(null)} className="px-2.5 py-1 text-xs text-gray-600">Cancel</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
