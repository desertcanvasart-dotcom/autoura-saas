'use client'

// ============================================
// Settings → Approvals: what AI agents propose, for a person to decide
// ============================================
// docs/integrations/APPROVAL-QUEUE.md. An agent never sends to a customer or
// supplier itself: it proposes, and someone who could do it themselves
// approves (the app then does exactly that, as them), switches the channel,
// or rejects it. An email is shown exactly as it will go first; one the agent
// worded itself can be edited. A task's rate requests can be approved
// together. Agents' reply drafts wait in Copilot and are listed here too.

import { msg, type UiLanguage, type Words } from '@/lib/i18n/core'
import { formatDate } from '@/lib/i18n/format'
import { whatText } from '@/lib/approvals/what-text'
import { CHANNEL_DEFAULT, isSendParts, SEND_PARTS_LABEL, type SendParts } from '@/lib/quotes/send-parts'
import { EXPIRED_ASK } from '@/lib/quotes/post-asking'
import type { ExpiredPrice } from '@/lib/pricing/expired-prices'
import { useCallback, useEffect, useState, useRef } from 'react'
import { previewBeforeSend } from '@/lib/email/show-preview'
import Link from 'next/link'
import {
  Bot, Mail, MessageCircle, Clock, Check, X, Send, ExternalLink, AlertTriangle, Building2, FileText, Truck, Sparkles, History,
} from 'lucide-react'
import { requestBadgeRefresh } from '@/lib/use-inbox-unread'
import { showToast } from '@/app/contexts/ToastContext'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { useQuoteWords } from '@/components/quotes/useQuoteWords'
import { useI18n } from '@/components/i18n/LanguageProvider'

type Channel = 'email' | 'whatsapp'

interface Intent {
  id: string
  task_id: string | null
  agent_name: string | null
  kind: 'quote.send' | 'supplier.request' | string
  target_table: string
  target_id: string
  payload: Record<string, unknown>
  preview: Record<string, unknown>
  reason: string | null
  status: string
  decided_by_name: string | null
  decided_at: string | null
  decision_note: string | null
  edited: boolean
  edit_diff: { channel?: { from: string; to: string }; parts?: { from: string; to: string }; message?: { from: string; to: string } } | null
  executed_at: string | null
  result: { whatsapp_url?: string; ran?: { parts?: unknown } } | null
  error: string | null
  expires_at: string
  created_at: string
  can_decide: boolean
}

interface AgentDraft {
  id: string
  thread_id: string
  draft_body: string
  send_channel: string | null
  agent_name: string | null
  created_at: string
  communication_threads: { client_name: string | null; contact_info: string | null; subject: string | null } | null
}

const STATUS: Record<string, { label: string; cls: string }> = {
  proposed: { label: msg('Waiting'), cls: 'bg-amber-50 text-amber-700' },
  approved: { label: msg('Approved — not sent yet'), cls: 'bg-blue-50 text-blue-700' },
  executed: { label: msg('Sent'), cls: 'bg-green-50 text-green-700' },
  failed: { label: msg('Failed'), cls: 'bg-red-50 text-red-700' },
  rejected: { label: msg('Rejected'), cls: 'bg-gray-100 text-gray-600' },
  expired: { label: msg('Expired'), cls: 'bg-gray-100 text-gray-500' },
  cancelled: { label: msg('Withdrawn by the agent'), cls: 'bg-gray-100 text-gray-500' },
}

function timeAgo(iso: string | null, t: Words['t']): string {
  if (!iso) return ''
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return t('just now')
  if (s < 3600) return t('{count} min ago', { count: Math.floor(s / 60) })
  if (s < 86400) return t('{count} h ago', { count: Math.floor(s / 3600) })
  return t('{count} d ago', { count: Math.floor(s / 86400) })
}

const day = (d: unknown, language: UiLanguage) => {
  if (typeof d !== 'string' || !d) return null
  const t = new Date(d)
  return Number.isNaN(t.getTime()) ? null : formatDate(t, language)
}

const str = (v: unknown) => (typeof v === 'string' && v ? v : null)

/** The company's approved WhatsApp message to a customer who went silent. */
const isFollowUp = (kind: string) => kind === 'whatsapp.follow_up'
const isRate = (kind: string) => kind.startsWith('rate.')
/** One personal email to a past client (docs/plans/PAST-CLIENT-AGENT.md). */
const isPastClient = (kind: string) => kind === 'client.past_trip'
/** The agent worded it: the approver may change the words. */
const isWorded = (kind: string) => kind === 'rate.reply' || kind === 'supplier.message' || isPastClient(kind)
/** Kinds that go one way only. */
const oneChannel = (kind: string) => isRate(kind) || isFollowUp(kind) || isPastClient(kind) || kind === 'supplier.message' || kind === 'supplier.cancel'
/** Sent in the company's own wording, so a task's can be approved together. */
const canGoTogether = (i: Intent) => i.status === 'proposed' && i.can_decide && !!i.task_id && (i.kind === 'rate.request' || i.kind === 'rate.remind')

function ChannelIcon({ channel }: { channel: unknown }) {
  return channel === 'whatsapp' ? <MessageCircle className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />
}

/** Where the record lives, so the person can look before deciding. */
function recordLink(i: Intent): string | null {
  if (i.kind === 'quote.send') return `/quotes/${i.payload.quote_type === 'b2b' ? 'b2b' : 'b2c'}/${i.target_id}`
  if (isRate(i.kind)) return '/tasks'
  if (isPastClient(i.kind)) return `/clients/${i.target_id}`
  if (isFollowUp(i.kind)) return str(i.preview.inbox_id) ? `/inbox?id=${i.preview.inbox_id}` : null
  const booking = str(i.payload.booking_id) ?? str(i.preview.booking_id)
  return booking ? `/bookings/${booking}` : null
}

function Details({ i }: { i: Intent }) {
  const { t, language, money } = useI18n()
  const p = i.preview
  const rows: Array<[string, string | null]> = i.kind === 'quote.send'
    ? [
        [t('Quote'), [str(p.quote_number), str(p.trip_name)].filter(Boolean).join(' · ') || null],
        [t('To'), [str(p.recipient_name), str(p.recipient)].filter(Boolean).join(' — ') || null],
        [t('Price'), p.selling_price != null ? money(p.selling_price, p.currency) : null],
      ]
    : isPastClient(i.kind)
    ? [
        [t('To'), [str(p.client_name), str(p.recipient)].filter(Boolean).join(' — ') || null],
        [t('Why'), str(p.why)],
        [t('Subject'), str(p.subject)],
      ]
    : isFollowUp(i.kind)
    ? [[t('To'), [str(p.recipient_name), str(p.recipient)].filter(Boolean).join(' · ') || null]]
    : isRate(i.kind)
    ? [
        [i.preview.is_alternative === true ? t('Alternative') : t('Supplier'), str(p.supplier_name)],
        [t('For', undefined, 'request'), [str(p.trip), str(p.stay)].filter(Boolean).join(' · ') || null],
        [t('Dates'), p.check_in ? (p.check_out && p.check_out !== p.check_in ? t('{from} to {to}', { from: day(p.check_in, language) ?? '', to: day(p.check_out, language) ?? '' }) : day(p.check_in, language)) : null],
        [t('Lines'), str(p.lines)],
        [t('Guests'), p.guests != null ? [`${p.guests}`, str(p.room_details), str(p.meal_plan)].filter(Boolean).join(' · ') : null],
        [t('To'), str(p.recipient)],
      ]
    : [
        [t('Supplier'), str(p.supplier_name)],
        [t('Service'), [str(p.service), day(p.service_date, language), str(p.service_time)].filter(Boolean).join(' · ') || null],
        [t('To'), str(p.recipient)],
      ]
  return (
    <dl className="mt-2 grid grid-cols-[auto,1fr] gap-x-3 gap-y-1 text-xs">
      {rows.filter(([, v]) => v).map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-gray-500">{k}</dt>
          <dd className="text-gray-800 break-words whitespace-pre-line">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export default function ApprovalsPage() {
  const { t, tn } = useI18n()
  const { say } = useQuoteWords()
  const [view, setView] = useState<'waiting' | 'history'>('waiting')
  const [intents, setIntents] = useState<Intent[]>([])
  const [drafts, setDrafts] = useState<AgentDraft[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [channel, setChannel] = useState<Record<string, Channel>>({})
  const [anyway, setAnyway] = useState<Record<string, boolean>>({})
  // Quote sends: the web page, the PDF or both (lib/quotes/send-parts).
  const [parts, setParts] = useState<Record<string, SendParts>>({})
  // Words the agent wrote, as the person changed them.
  const [words, setWords] = useState<Record<string, string>>({})
  const [rejecting, setRejecting] = useState<string | null>(null)
  const [note, setNote] = useState('')

  // The latest words, for a load that must not run again when they change.
  const latestT = useRef(t)
  useEffect(() => { latestT.current = t })

  const load = useCallback(async (v: 'waiting' | 'history') => {
    try {
      const res = await fetch(`/api/approvals?view=${v}`)
      const data = await res.json()
      if (data.success) {
        setIntents(data.intents)
        setDrafts(data.drafts ?? [])
      } else {
        showToast('error', latestT.current(data.error || msg('Could not load approvals')))
      }
    } catch {
      showToast('error', latestT.current(msg('Could not load approvals')))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { setLoading(true); load(view) }, [view, load])

  const dialog = useConfirmDialog()
  const after = async () => { requestBadgeRefresh(); await load(view) }

  const post = async (id: string, action: 'approve' | 'reject' | 'sent', body: Record<string, unknown> = {}) => {
    setBusy(id)
    try {
      const res = await fetch(`/api/approvals/${id}/${action}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      return { ok: res.ok, data }
    } finally {
      setBusy(null)
    }
  }

  // Prices used outside their dates: the approver confirms them, and it goes on.
  const approveExpired = async (i: Intent, error: string, expired: unknown, before: string[]) => {
    const keys = (Array.isArray(expired) ? expired as ExpiredPrice[] : []).map(e => e.key).filter(k => !before.includes(k))
    if (keys.length === 0) { showToast('error', t(error)); return }
    if (await dialog.confirm({ title: t('Some prices are out of date'), message: `${say(error, { expired: expired as ExpiredPrice[] })} ${t(EXPIRED_ASK)}`, confirmText: t('Use these prices'), variant: 'warning' })) {
      await approve(i, [...before, ...keys])
    }
  }

  const approve = async (i: Intent, confirmed: string[] = []) => {
    const proposed = (i.payload.channel === 'whatsapp' ? 'whatsapp' : 'email') as Channel
    const chosen = channel[i.id] ?? proposed
    const body = {
      ...(chosen !== proposed ? { channel: chosen } : {}),
      ...(i.kind === 'quote.send' && parts[i.id] ? { parts: parts[i.id] } : {}),
      ...(anyway[i.id] ? { allow_incomplete: true } : {}),
      ...(confirmed.length ? { confirm_expired: confirmed } : {}),
      ...(isWorded(i.kind) && words[i.id] !== undefined ? { message: words[i.id] } : {}),
    }
    if (chosen === 'email') {
      setBusy(i.id)
      try {
        if (!(await previewBeforeSend(`/api/approvals/${i.id}/approve`, body))) return
      } catch (e) {
        const refused = e as Error & { code?: string; expired?: unknown }
        if (refused.code === 'expired_prices') { setBusy(null); await approveExpired(i, refused.message, refused.expired, confirmed); return }
        if (refused.code === 'incomplete') setAnyway(a => ({ ...a, [i.id]: false }))
        showToast('error', e instanceof Error ? t(e.message) : t('The email could not be prepared'))
        await after()
        return
      } finally {
        setBusy(null)
      }
    }
    const { ok, data } = await post(i.id, 'approve', body)
    if (!ok) {
      if (data.code === 'expired_prices') { await approveExpired(i, data.error, data.expired, confirmed); return }
      if (data.code === 'incomplete') setAnyway(a => ({ ...a, [i.id]: false }))
      showToast('error', t(data.error || 'Not sent'))
      await after()
      return
    }
    if (data.whatsapp_url) {
      window.open(data.whatsapp_url, '_blank', 'noopener')
      showToast('success', t('WhatsApp opened — press send there, then Mark sent here'))
    } else {
      showToast('success', t('Approved and sent'))
    }
    await after()
  }

  const approveTogether = async (taskId: string, group: Intent[]) => {
    const body = { task_id: taskId, ids: group.map(i => i.id) }
    setBusy(taskId)
    try {
      if (!(await previewBeforeSend('/api/approvals/approve-all', body, n => tn(n, { one: 'Send {count} email', other: 'Send {count} emails' })))) return
      const res = await fetch('/api/approvals/approve-all', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await res.json().catch(() => ({})) as { sent?: number; failed?: Array<{ what: string; error: string }>; error?: string }
      const failed = data.failed ?? []
      if (data.sent) showToast('success', tn(data.sent, { one: '{count} sent', other: '{count} sent' }))
      if (failed.length) showToast('error', t('{count} not sent. {what}: {reason}', { count: failed.length, what: whatText(failed[0].what, t), reason: t(failed[0].error) }))
      else if (!data.sent) showToast('error', t(data.error || 'Nothing was sent'))
    } catch (e) {
      showToast('error', e instanceof Error ? t(e.message) : t('Nothing was sent'))
    } finally {
      setBusy(null)
    }
    await after()
  }

  const reject = async (i: Intent) => {
    const { ok, data } = await post(i.id, 'reject', note.trim() ? { note: note.trim() } : {})
    showToast(ok ? 'success' : 'error', ok ? t('Rejected') : t(data.error || 'Could not reject'))
    setRejecting(null)
    setNote('')
    await after()
  }

  const markSent = async (i: Intent) => {
    const { ok, data } = await post(i.id, 'sent')
    showToast(ok ? 'success' : 'error', ok ? t('Marked sent — the line is Requested') : t(data.error || 'Could not mark sent'))
    await after()
  }

  const tab = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
      active ? 'bg-primary-500 border-primary-500 text-white' : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
    }`

  const renderIntent = (i: Intent) => {
    const st = STATUS[i.status] ?? { label: i.status, cls: 'bg-gray-100 text-gray-600' }
    const proposed = (i.payload.channel === 'whatsapp' ? 'whatsapp' : 'email') as Channel
    const chosen = channel[i.id] ?? proposed
    // Also when a price went missing, or was only found missing, after it was proposed.
    const incomplete = i.kind === 'quote.send' && (i.preview.complete === false || anyway[i.id] !== undefined)
    const clientQuote = i.kind === 'quote.send' && i.payload.quote_type !== 'b2b'
    const agentParts = isSendParts(i.payload.parts) ? i.payload.parts : null
    const chosenParts: SendParts = parts[i.id] ?? agentParts ?? CHANNEL_DEFAULT[chosen]
    const link = recordLink(i)
    const waiting = i.status === 'proposed'
    const awaitingSend = i.status === 'approved' && !!i.result?.whatsapp_url
    return (
      <div key={i.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              {i.kind === 'quote.send' ? <FileText className="h-4 w-4 text-gray-400" /> : isFollowUp(i.kind) ? <MessageCircle className="h-4 w-4 text-gray-400" /> : isRate(i.kind) ? <Building2 className="h-4 w-4 text-gray-400" /> : isPastClient(i.kind) ? <Mail className="h-4 w-4 text-gray-400" /> : <Truck className="h-4 w-4 text-gray-400" />}
              <h3 className="text-sm font-semibold text-gray-900">{whatText(str(i.preview.what) ?? i.kind, t)}</h3>
              <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${st.cls}`}>{t(st.label)}</span>
              {incomplete && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700">
                  <AlertTriangle className="h-3 w-3" /> {i.preview.unpriced_services ? tn(Number(i.preview.unpriced_services), { one: '{count} service(s) with no price', other: '{count} service(s) with no price' }) : t('Some services with no price')}
                </span>
              )}
              {i.preview.reminder === true && <span className="text-xs text-gray-500">{t('reminder')}</span>}
            </div>
            <div className="flex items-center gap-3 mt-1 text-xs text-gray-500 flex-wrap">
              <span className="flex items-center gap-1"><Bot className="h-3 w-3" />{i.agent_name || t('AI agent')} {t('(AI agent)')}</span>
              <span className="flex items-center gap-1"><ChannelIcon channel={i.payload.channel} />{i.payload.channel === 'whatsapp' ? 'WhatsApp' : t('Email')}{clientQuote ? ` — ${t(SEND_PARTS_LABEL[isSendParts(i.result?.ran?.parts) ? i.result?.ran?.parts as SendParts : chosenParts])}` : ''}</span>
              <span className="flex items-center gap-1 text-gray-400"><Clock className="h-3 w-3" />{timeAgo(i.created_at, t)}</span>
              {link && <Link href={link} className="flex items-center gap-1 text-primary-600 hover:underline"><ExternalLink className="h-3 w-3" />{t('Open')}</Link>}
            </div>
            <Details i={i} />
            {isWorded(i.kind) && (waiting && i.can_decide ? (
              <label className="mt-2 block text-xs text-gray-500">
                {t('The email (you can change it; your sign-off is added)')}
                <textarea
                  value={words[i.id] ?? str(i.payload.message) ?? ''}
                  onChange={e => setWords(w => ({ ...w, [i.id]: e.target.value }))}
                  maxLength={3000}
                  rows={7}
                  dir="auto"
                  className="mt-1 block w-full rounded border-gray-300 text-sm text-gray-900"
                />
              </label>
            ) : (
              <p className="mt-2 whitespace-pre-wrap text-xs text-gray-700">{i.edit_diff?.message?.to ?? str(i.payload.message)}</p>
            ))}
            {isFollowUp(i.kind) && str(i.preview.message) && (
              <div className="mt-2 text-xs text-gray-500">
                {t('Your approved follow-up message. Its words are fixed:')}
                <p dir="auto" className="mt-1 whitespace-pre-wrap rounded-lg bg-gray-50 border border-gray-200 p-2 text-sm text-gray-800">{str(i.preview.message)}</p>
              </div>
            )}
            {i.reason && (
              <p className="mt-2 text-xs text-gray-600 border-l-2 border-gray-200 pl-2">
                <span className="text-gray-400">{t('The agent says:')} </span>“{i.reason}”
              </p>
            )}
            {view === 'history' && (
              <p className="mt-2 text-xs text-gray-500">
                {i.decided_by_name ? t(i.status === 'rejected' ? 'Rejected by {name} {when}' : 'Approved by {name} {when}', { name: i.decided_by_name, when: timeAgo(i.decided_at, t) }) : null}
                {i.edited && i.edit_diff?.channel ? ` · ${t('channel changed to {channel}', { channel: i.edit_diff.channel.to === 'whatsapp' ? 'WhatsApp' : t('email') })}` : ''}
                {i.edited && i.edit_diff?.parts && isSendParts(i.edit_diff.parts.to) ? ` · ${t('sent as {what}', { what: t(SEND_PARTS_LABEL[i.edit_diff.parts.to]) })}` : ''}
                {i.edit_diff?.message ? t(' · wording changed') : ''}
                {i.decision_note ? ` · “${i.decision_note}”` : ''}
                {i.error ? <span className="block text-red-600 mt-1">{t(i.error)}</span> : null}
              </p>
            )}
          </div>

          {waiting && i.can_decide && (
            <div className="flex flex-col gap-2 sm:w-56 shrink-0">
              {!oneChannel(i.kind) && <label className="text-xs text-gray-500">
                {t('Send by')}
                <select
                  className="mt-1 block w-full rounded border-gray-300 text-sm"
                  value={chosen}
                  onChange={e => setChannel(c => ({ ...c, [i.id]: e.target.value as Channel }))}
                >
                  <option value="email">{t('Email')}</option>
                  <option value="whatsapp">WhatsApp</option>
                </select>
              </label>}
              {clientQuote && (
                <label className="text-xs text-gray-500">
                  {t('What to send')}
                  <select
                    className="mt-1 block w-full rounded border-gray-300 text-sm"
                    value={chosenParts}
                    onChange={e => setParts(p => ({ ...p, [i.id]: e.target.value as SendParts }))}
                  >
                    <option value="page">{t('Web page')}</option>
                    <option value="pdf">PDF</option>
                    <option value="both">{t('Both')}</option>
                  </select>
                </label>
              )}
              {incomplete && (
                <label className="flex items-center gap-2 text-xs text-gray-700">
                  <input type="checkbox" checked={!!anyway[i.id]} onChange={e => setAnyway(a => ({ ...a, [i.id]: e.target.checked }))} />
                  {t('Send anyway, with services unpriced')}
                </label>
              )}
              <button
                disabled={!!busy || (incomplete && !anyway[i.id])}
                onClick={() => approve(i)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium bg-primary-500 text-white hover:bg-primary-600 disabled:opacity-50"
              >
                <Check className="h-4 w-4" /> {i.kind === 'supplier.request' && chosen === 'whatsapp' ? t('Approve — open WhatsApp') : chosen === 'email' ? t('See the email and send') : t('Approve and send')}
              </button>
              {rejecting === i.id ? (
                <div className="flex flex-col gap-1">
                  <textarea
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    maxLength={1000}
                    rows={2}
                    placeholder={t('Why (optional — the agent can read it)')}
                    className="rounded border-gray-300 text-sm"
                  />
                  <div className="flex gap-2">
                    <button disabled={busy === i.id} onClick={() => reject(i)} className="flex-1 px-3 py-1.5 rounded-md text-sm font-medium bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">{t('Reject')}</button>
                    <button onClick={() => { setRejecting(null); setNote('') }} className="px-3 py-1.5 rounded-md text-sm border border-gray-300 text-gray-600">{t('Cancel')}</button>
                  </div>
                </div>
              ) : (
                <button
                  disabled={busy === i.id}
                  onClick={() => { setRejecting(i.id); setNote('') }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  <X className="h-4 w-4" /> {t('Reject')}
                </button>
              )}
            </div>
          )}
          {waiting && !i.can_decide && (
            <p className="text-xs text-gray-500 sm:w-56">{t('Needs a manager: only someone who could send this themselves can approve it.')}</p>
          )}
          {awaitingSend && i.can_decide && (
            <div className="flex flex-col gap-2 sm:w-56 shrink-0">
              <a href={i.result!.whatsapp_url} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-50">
                <MessageCircle className="h-4 w-4" /> {t('Open WhatsApp again')}
              </a>
              <button disabled={busy === i.id} onClick={() => markSent(i)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium bg-primary-500 text-white hover:bg-primary-600 disabled:opacity-50">
                <Send className="h-4 w-4" /> {t('Mark sent')}
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  // Two or more rate requests for one task stand together, under one button.
  const groups = new Map<string, Intent[]>()
  for (const i of intents) if (canGoTogether(i)) groups.set(i.task_id!, [...(groups.get(i.task_id!) ?? []), i])
  const shown = new Set<string>()
  const cards = intents.map(i => {
    const group = canGoTogether(i) ? groups.get(i.task_id!)! : []
    if (view !== 'waiting' || group.length < 2) return renderIntent(i)
    if (shown.has(i.task_id!)) return null
    shown.add(i.task_id!)
    const trip = group.map(g => str(g.preview.trip)).find(Boolean)
    return (
      <section key={`task-${i.task_id}`} className="rounded-lg border border-primary-200 bg-primary-50/40 p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-gray-900">{trip ? t('{count} rate requests for trip {trip}', { count: group.length, trip }) : t('{count} rate requests for one task', { count: group.length })}</h2>
          <button type="button" disabled={!!busy} onClick={() => approveTogether(i.task_id!, group)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium bg-primary-500 text-white hover:bg-primary-600 disabled:opacity-50">
            <Check className="h-4 w-4" /> {t('See all {count} and send', { count: group.length })}
          </button>
        </div>
        {group.map(renderIntent)}
      </section>
    )
  })

  return (
    // The title and first line come from the Settings layout.
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
      <p className="text-sm text-gray-500">
        {t('An email is shown as it will go before you send it, signed with your name. A proposal nobody answers expires after 7 days.')}
      </p>

      <div className="flex gap-2 mt-4">
        <button className={tab(view === 'waiting')} onClick={() => setView('waiting')}><Clock className="h-4 w-4" /> {t('Waiting')}</button>
        <button className={tab(view === 'history')} onClick={() => setView('history')}><History className="h-4 w-4" /> {t('History')}</button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center min-h-[200px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {intents.length === 0 && (
            <p className="text-sm text-gray-500 py-8 text-center">
              {view === 'waiting' ? t('Nothing is waiting for approval.') : t('No decisions yet.')}
            </p>
          )}
          {cards}

          {view === 'waiting' && drafts.length > 0 && (
            <div className="pt-4">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
                <Sparkles className="h-4 w-4 text-primary-500" /> {t('Reply drafts from agents')}
              </h2>
              <p className="text-xs text-gray-500">{t('They wait in Copilot, where you edit, approve and send them.')}</p>
              <div className="mt-2 space-y-2">
                {drafts.map(d => (
                  <Link key={d.id} href={`/copilot?thread=${d.thread_id}`}
                    className="block bg-white border border-gray-200 rounded-lg p-3 hover:border-primary-300">
                    <div className="flex items-center gap-2 text-xs text-gray-500 flex-wrap">
                      <Bot className="h-3 w-3" />{d.agent_name || t('AI agent')}
                      <ChannelIcon channel={d.send_channel} />
                      <span className="font-medium text-gray-800">{d.communication_threads?.client_name || d.communication_threads?.contact_info || t('Conversation')}</span>
                      <span className="text-gray-400">{timeAgo(d.created_at, t)}</span>
                    </div>
                    <p className="mt-1 text-sm text-gray-700 line-clamp-2">{d.draft_body}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
