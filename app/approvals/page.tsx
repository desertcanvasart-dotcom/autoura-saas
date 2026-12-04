'use client'

// ============================================
// Approvals — what AI agents propose, for a person to decide
// ============================================
// docs/integrations/APPROVAL-QUEUE.md. An agent never sends to a customer or
// supplier itself: it proposes, and someone who could do it themselves
// approves (the app then does exactly that, as them), switches the channel,
// or rejects it. Agents' reply drafts wait in Copilot and are listed here too.

import { CHANNEL_DEFAULT, isSendParts, SEND_PARTS_LABEL, type SendParts } from '@/lib/quotes/send-parts'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ShieldCheck, Bot, Mail, MessageCircle, Clock, Check, X, Send, ExternalLink, AlertTriangle, FileText, Truck, Sparkles, History,
} from 'lucide-react'
import { formatMoney } from '@/lib/currency-totals'
import { requestBadgeRefresh } from '@/lib/use-inbox-unread'
import { showToast } from '@/app/contexts/ToastContext'

type Channel = 'email' | 'whatsapp'

interface Intent {
  id: string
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
  edit_diff: { channel?: { from: string; to: string }; parts?: { from: string; to: string } } | null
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
  proposed: { label: 'Waiting', cls: 'bg-amber-50 text-amber-700' },
  approved: { label: 'Approved — not sent yet', cls: 'bg-blue-50 text-blue-700' },
  executed: { label: 'Sent', cls: 'bg-green-50 text-green-700' },
  failed: { label: 'Failed', cls: 'bg-red-50 text-red-700' },
  rejected: { label: 'Rejected', cls: 'bg-gray-100 text-gray-600' },
  expired: { label: 'Expired', cls: 'bg-gray-100 text-gray-500' },
  cancelled: { label: 'Withdrawn by the agent', cls: 'bg-gray-100 text-gray-500' },
}

function timeAgo(iso: string | null): string {
  if (!iso) return ''
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return `${Math.floor(s / 86400)} d ago`
}

const day = (d: unknown) => {
  if (typeof d !== 'string' || !d) return null
  const t = new Date(d)
  return Number.isNaN(t.getTime()) ? null : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

const str = (v: unknown) => (typeof v === 'string' && v ? v : null)

function ChannelIcon({ channel }: { channel: unknown }) {
  return channel === 'whatsapp' ? <MessageCircle className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />
}

/** Where the record lives, so the person can look before deciding. */
function recordLink(i: Intent): string | null {
  if (i.kind === 'quote.send') return `/quotes/${i.payload.quote_type === 'b2b' ? 'b2b' : 'b2c'}/${i.target_id}`
  const booking = str(i.payload.booking_id) ?? str(i.preview.booking_id)
  return booking ? `/bookings/${booking}` : null
}

function Details({ i }: { i: Intent }) {
  const p = i.preview
  const rows: Array<[string, string | null]> = i.kind === 'quote.send'
    ? [
        ['Quote', [str(p.quote_number), str(p.trip_name)].filter(Boolean).join(' · ') || null],
        ['To', [str(p.recipient_name), str(p.recipient)].filter(Boolean).join(' — ') || null],
        ['Price', p.selling_price != null ? formatMoney(p.selling_price, p.currency) : null],
      ]
    : [
        ['Supplier', str(p.supplier_name)],
        ['Service', [str(p.service), day(p.service_date), str(p.service_time)].filter(Boolean).join(' · ') || null],
        ['To', str(p.recipient)],
      ]
  return (
    <dl className="mt-2 grid grid-cols-[auto,1fr] gap-x-3 gap-y-1 text-xs">
      {rows.filter(([, v]) => v).map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-gray-500">{k}</dt>
          <dd className="text-gray-800 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export default function ApprovalsPage() {
  const [view, setView] = useState<'waiting' | 'history'>('waiting')
  const [intents, setIntents] = useState<Intent[]>([])
  const [drafts, setDrafts] = useState<AgentDraft[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [channel, setChannel] = useState<Record<string, Channel>>({})
  const [anyway, setAnyway] = useState<Record<string, boolean>>({})
  // Quote sends: the web page, the PDF or both (lib/quotes/send-parts).
  const [parts, setParts] = useState<Record<string, SendParts>>({})
  const [rejecting, setRejecting] = useState<string | null>(null)
  const [note, setNote] = useState('')

  const load = useCallback(async (v: 'waiting' | 'history') => {
    try {
      const res = await fetch(`/api/approvals?view=${v}`)
      const data = await res.json()
      if (data.success) {
        setIntents(data.intents)
        setDrafts(data.drafts ?? [])
      } else {
        showToast('error', data.error || 'Could not load approvals')
      }
    } catch {
      showToast('error', 'Could not load approvals')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { setLoading(true); load(view) }, [view, load])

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

  const approve = async (i: Intent) => {
    const proposed = (i.payload.channel === 'whatsapp' ? 'whatsapp' : 'email') as Channel
    const chosen = channel[i.id] ?? proposed
    const { ok, data } = await post(i.id, 'approve', {
      ...(chosen !== proposed ? { channel: chosen } : {}),
      ...(i.kind === 'quote.send' && parts[i.id] ? { parts: parts[i.id] } : {}),
      ...(anyway[i.id] ? { allow_incomplete: true } : {}),
    })
    if (!ok) {
      if (data.code === 'incomplete') setAnyway(a => ({ ...a, [i.id]: false }))
      showToast('error', data.error || 'Not sent')
      await after()
      return
    }
    if (data.whatsapp_url) {
      window.open(data.whatsapp_url, '_blank', 'noopener')
      showToast('success', 'WhatsApp opened — press send there, then Mark sent here')
    } else {
      showToast('success', 'Approved and sent')
    }
    await after()
  }

  const reject = async (i: Intent) => {
    const { ok, data } = await post(i.id, 'reject', note.trim() ? { note: note.trim() } : {})
    showToast(ok ? 'success' : 'error', ok ? 'Rejected' : data.error || 'Could not reject')
    setRejecting(null)
    setNote('')
    await after()
  }

  const markSent = async (i: Intent) => {
    const { ok, data } = await post(i.id, 'sent')
    showToast(ok ? 'success' : 'error', ok ? 'Marked sent — the line is Requested' : data.error || 'Could not mark sent')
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
    const incomplete = i.kind === 'quote.send' && i.preview.complete === false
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
              {i.kind === 'quote.send' ? <FileText className="h-4 w-4 text-gray-400" /> : <Truck className="h-4 w-4 text-gray-400" />}
              <h3 className="text-sm font-semibold text-gray-900">{str(i.preview.what) ?? i.kind}</h3>
              <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${st.cls}`}>{st.label}</span>
              {incomplete && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700">
                  <AlertTriangle className="h-3 w-3" /> {String(i.preview.unpriced_services)} service(s) with no price
                </span>
              )}
              {i.preview.reminder === true && <span className="text-xs text-gray-500">reminder</span>}
            </div>
            <div className="flex items-center gap-3 mt-1 text-xs text-gray-500 flex-wrap">
              <span className="flex items-center gap-1"><Bot className="h-3 w-3" />{i.agent_name || 'AI agent'} (AI agent)</span>
              <span className="flex items-center gap-1"><ChannelIcon channel={i.payload.channel} />{i.payload.channel === 'whatsapp' ? 'WhatsApp' : 'Email'}{clientQuote ? ` — ${SEND_PARTS_LABEL[isSendParts(i.result?.ran?.parts) ? i.result?.ran?.parts as SendParts : chosenParts]}` : ''}</span>
              <span className="flex items-center gap-1 text-gray-400"><Clock className="h-3 w-3" />{timeAgo(i.created_at)}</span>
              {link && <Link href={link} className="flex items-center gap-1 text-primary-600 hover:underline"><ExternalLink className="h-3 w-3" />Open</Link>}
            </div>
            <Details i={i} />
            {i.reason && (
              <p className="mt-2 text-xs text-gray-600 border-l-2 border-gray-200 pl-2">
                <span className="text-gray-400">The agent says: </span>“{i.reason}”
              </p>
            )}
            {view === 'history' && (
              <p className="mt-2 text-xs text-gray-500">
                {i.decided_by_name ? `${i.status === 'rejected' ? 'Rejected' : 'Approved'} by ${i.decided_by_name} ${timeAgo(i.decided_at)}` : null}
                {i.edited && i.edit_diff?.channel ? ` · channel changed to ${i.edit_diff.channel.to === 'whatsapp' ? 'WhatsApp' : 'email'}` : ''}
                {i.edited && i.edit_diff?.parts && isSendParts(i.edit_diff.parts.to) ? ` · sent as ${SEND_PARTS_LABEL[i.edit_diff.parts.to]}` : ''}
                {i.decision_note ? ` · “${i.decision_note}”` : ''}
                {i.error ? <span className="block text-red-600 mt-1">{i.error}</span> : null}
              </p>
            )}
          </div>

          {waiting && i.can_decide && (
            <div className="flex flex-col gap-2 sm:w-56 shrink-0">
              <label className="text-xs text-gray-500">
                Send by
                <select
                  className="mt-1 block w-full rounded border-gray-300 text-sm"
                  value={chosen}
                  onChange={e => setChannel(c => ({ ...c, [i.id]: e.target.value as Channel }))}
                >
                  <option value="email">Email</option>
                  <option value="whatsapp">WhatsApp</option>
                </select>
              </label>
              {clientQuote && (
                <label className="text-xs text-gray-500">
                  What to send
                  <select
                    className="mt-1 block w-full rounded border-gray-300 text-sm"
                    value={chosenParts}
                    onChange={e => setParts(p => ({ ...p, [i.id]: e.target.value as SendParts }))}
                  >
                    <option value="page">Web page</option>
                    <option value="pdf">PDF</option>
                    <option value="both">Both</option>
                  </select>
                </label>
              )}
              {incomplete && (
                <label className="flex items-center gap-2 text-xs text-gray-700">
                  <input type="checkbox" checked={!!anyway[i.id]} onChange={e => setAnyway(a => ({ ...a, [i.id]: e.target.checked }))} />
                  Send anyway, with services unpriced
                </label>
              )}
              <button
                disabled={busy === i.id || (incomplete && !anyway[i.id])}
                onClick={() => approve(i)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium bg-primary-500 text-white hover:bg-primary-600 disabled:opacity-50"
              >
                <Check className="h-4 w-4" /> {i.kind === 'supplier.request' && chosen === 'whatsapp' ? 'Approve — open WhatsApp' : 'Approve and send'}
              </button>
              {rejecting === i.id ? (
                <div className="flex flex-col gap-1">
                  <textarea
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    maxLength={1000}
                    rows={2}
                    placeholder="Why (optional — the agent can read it)"
                    className="rounded border-gray-300 text-sm"
                  />
                  <div className="flex gap-2">
                    <button disabled={busy === i.id} onClick={() => reject(i)} className="flex-1 px-3 py-1.5 rounded-md text-sm font-medium bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">Reject</button>
                    <button onClick={() => { setRejecting(null); setNote('') }} className="px-3 py-1.5 rounded-md text-sm border border-gray-300 text-gray-600">Cancel</button>
                  </div>
                </div>
              ) : (
                <button
                  disabled={busy === i.id}
                  onClick={() => { setRejecting(i.id); setNote('') }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  <X className="h-4 w-4" /> Reject
                </button>
              )}
            </div>
          )}
          {waiting && !i.can_decide && (
            <p className="text-xs text-gray-500 sm:w-56">Needs a manager: only someone who could send this themselves can approve it.</p>
          )}
          {awaitingSend && i.can_decide && (
            <div className="flex flex-col gap-2 sm:w-56 shrink-0">
              <a href={i.result!.whatsapp_url} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-50">
                <MessageCircle className="h-4 w-4" /> Open WhatsApp again
              </a>
              <button disabled={busy === i.id} onClick={() => markSent(i)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium bg-primary-500 text-white hover:bg-primary-600 disabled:opacity-50">
                <Send className="h-4 w-4" /> Mark sent
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-6 w-6 text-primary-600" />
        <h1 className="text-xl font-semibold text-gray-900">Approvals</h1>
      </div>
      <p className="mt-1 text-sm text-gray-500">
        Your AI agents never send to a client or supplier themselves. They propose; you approve, change the channel, or reject.
        Approving sends exactly what you see, as you. A proposal nobody answers expires after 7 days.
      </p>

      <div className="flex gap-2 mt-4">
        <button className={tab(view === 'waiting')} onClick={() => setView('waiting')}><Clock className="h-4 w-4" /> Waiting</button>
        <button className={tab(view === 'history')} onClick={() => setView('history')}><History className="h-4 w-4" /> History</button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center min-h-[200px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {intents.length === 0 && (
            <p className="text-sm text-gray-500 py-8 text-center">
              {view === 'waiting' ? 'Nothing is waiting for approval.' : 'No decisions yet.'}
            </p>
          )}
          {intents.map(renderIntent)}

          {view === 'waiting' && drafts.length > 0 && (
            <div className="pt-4">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
                <Sparkles className="h-4 w-4 text-primary-500" /> Reply drafts from agents
              </h2>
              <p className="text-xs text-gray-500">They wait in Copilot, where you edit, approve and send them.</p>
              <div className="mt-2 space-y-2">
                {drafts.map(d => (
                  <Link key={d.id} href={`/copilot?thread=${d.thread_id}`}
                    className="block bg-white border border-gray-200 rounded-lg p-3 hover:border-primary-300">
                    <div className="flex items-center gap-2 text-xs text-gray-500 flex-wrap">
                      <Bot className="h-3 w-3" />{d.agent_name || 'AI agent'}
                      <ChannelIcon channel={d.send_channel} />
                      <span className="font-medium text-gray-800">{d.communication_threads?.client_name || d.communication_threads?.contact_info || 'Conversation'}</span>
                      <span className="text-gray-400">{timeAgo(d.created_at)}</span>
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
