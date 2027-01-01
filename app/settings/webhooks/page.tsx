'use client'

// ============================================
// Settings → Webhooks
// ============================================
// Your own systems told when something happens in Autoura: a new lead, a
// quote accepted, a booking confirmed, a payment recorded. Each endpoint gets
// a signing secret (shown once), the events it wants, a test button and its
// delivery log. Migration 478, docs/integrations/PLAN.md Part A.

import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle, CheckCircle2, ChevronDown, ChevronRight, Copy, KeyRound, Loader2, Pause, Play, Plus, RotateCcw, Send, Trash2, Webhook, X,
} from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { msg } from '@/lib/i18n/core'

interface CatalogueEntry { type: string; group: string; label: string; description: string; schemaVersion: number }
interface Subscription {
  id: string
  url: string
  description: string | null
  event_types: string[]
  status: 'active' | 'paused' | 'disabled_failing'
  consecutive_failures: number
  last_success_at: string | null
  last_failure_at: string | null
  disabled_reason: string | null
  previous_secret_expires_at: string | null
  created_at: string
}
interface Delivery {
  id: number
  status: string
  attempts: number
  next_attempt_at: string
  last_http_status: number | null
  last_error: string | null
  last_duration_ms: number | null
  delivered_at: string | null
  created_at: string
  outbound_event_log: { event_type: string; occurred_at: string } | null
}
interface Notice { kind: 'success' | 'error'; text: string }

const inputCls = 'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent'
const smallBtn = 'px-2.5 py-1.5 text-xs text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 inline-flex items-center gap-1 disabled:opacity-40'

const STATUS_BADGE: Record<Subscription['status'], { label: string; cls: string }> = {
  active: { label: msg('Active'), cls: 'bg-green-100 text-green-800' },
  paused: { label: msg('Paused'), cls: 'bg-gray-100 text-gray-700' },
  disabled_failing: { label: msg('Switched off — failing'), cls: 'bg-red-100 text-red-800' },
}
const DELIVERY_BADGE: Record<string, string> = {
  delivered: 'bg-green-100 text-green-800',
  pending: 'bg-blue-100 text-blue-800',
  delivering: 'bg-blue-100 text-blue-800',
  failed: 'bg-amber-100 text-amber-800',
  dead: 'bg-red-100 text-red-800',
}

// Delivery states, as the table says them.
const DELIVERY_WORD: Record<string, string> = {
  delivered: msg('delivered'), pending: msg('pending'), delivering: msg('delivering'), failed: msg('failed'), dead: msg('dead'),
}

export default function WebhooksPage() {
  const { t, language, locale } = useI18n()
  const dialog = useConfirmDialog()
  const [subs, setSubs] = useState<Subscription[]>([])
  const [catalogue, setCatalogue] = useState<CatalogueEntry[]>([])
  const [configured, setConfigured] = useState(true)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState<{ url: string; description: string; events: string[] }>({ url: '', description: '', events: [] })
  const [secret, setSecret] = useState<{ forUrl: string; value: string } | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [deliveries, setDeliveries] = useState<Record<string, Delivery[] | 'loading'>>({})

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/settings/webhooks')
      const json = await res.json()
      if (!json.success) throw new Error(json.error)
      setSubs(json.data.subscriptions)
      setCatalogue(json.data.catalogue)
      setConfigured(json.data.configured)
      setState('ready')
    } catch {
      setState('failed')
    }
  }, [])
  useEffect(() => { load() }, [load])

  const call = async (key: string, url: string, init: RequestInit, ok: string) => {
    setBusy(key)
    setNotice(null)
    try {
      const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json' } })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) throw new Error(json.error ? t(json.error) : `HTTP ${res.status}`)
      if (ok) setNotice({ kind: 'success', text: ok })
      return json
    } catch (e) {
      setNotice({ kind: 'error', text: e instanceof Error ? e.message : String(e) })
      return null
    } finally {
      setBusy(null)
    }
  }

  const loadDeliveries = async (id: string) => {
    setDeliveries(d => ({ ...d, [id]: 'loading' }))
    const res = await fetch(`/api/settings/webhooks/${id}/deliveries`).then(r => r.json()).catch(() => null)
    setDeliveries(d => ({ ...d, [id]: res?.success ? res.data.deliveries : [] }))
  }

  const toggleOpen = (id: string) => {
    if (open === id) return setOpen(null)
    setOpen(id)
    loadDeliveries(id)
  }

  const create = async () => {
    const json = await call('create', '/api/settings/webhooks', {
      method: 'POST', body: JSON.stringify({ url: form.url, description: form.description, event_types: form.events }),
    }, '')
    if (!json) return
    setSecret({ forUrl: json.data.subscription.url, value: json.data.secret })
    setForm({ url: '', description: '', events: [] })
    setAdding(false)
    load()
  }

  const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(language === 'en' ? undefined : locale) : '—')
  const groups = [...new Set(catalogue.map(c => c.group))]
  const labelOf = (type: string) => t(catalogue.find(c => c.type === type)?.label ?? type)
  const toggleEvent = (type: string) =>
    setForm(f => ({ ...f, events: f.events.includes(type) ? f.events.filter(x => x !== type) : [...f.events, type] }))

  if (state === 'loading') return <div className="p-8 flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> {t('Loading webhooks…')}</div>
  if (state === 'failed') return <div className="p-8 text-red-700">{t('Could not load your webhooks. Only owners and admins can open this page.')}</div>

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2"><Webhook className="w-6 h-6" /> {t('Webhooks')}</h1>
          <p className="text-sm text-gray-600 mt-1 max-w-2xl">
            <SentenceWith
              text={t('Tell your own systems when something happens in Autoura. Each event is a signed {post} to your URL within a few seconds, carrying ids and status only — your system reads the details through the API. Failed deliveries are retried for about two days.')}
              parts={{ post: <code>POST</code> }}
            />
          </p>
        </div>
        {!adding && configured && (
          <button onClick={() => setAdding(true)} className="px-3 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 inline-flex items-center gap-1.5 shrink-0">
            <Plus className="w-4 h-4" /> {t('Add endpoint')}
          </button>
        )}
      </div>

      {!configured && (
        <div className="p-3 rounded-lg bg-amber-50 text-amber-900 text-sm flex gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" /> {t('Webhooks are not switched on for this server yet. Ask your Autoura administrator.')}
        </div>
      )}

      {notice && (
        <div className={`p-3 rounded-lg text-sm flex items-start gap-2 ${notice.kind === 'success' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {notice.kind === 'success' ? <CheckCircle2 className="w-4 h-4 mt-0.5" /> : <AlertCircle className="w-4 h-4 mt-0.5" />}
          <span className="flex-1">{notice.text}</span>
          <button onClick={() => setNotice(null)} aria-label={t('Dismiss')}><X className="w-4 h-4" /></button>
        </div>
      )}

      {secret && (
        <div className="p-4 rounded-lg border-2 border-amber-300 bg-amber-50 space-y-2">
          <div className="font-medium text-amber-900 flex items-center gap-2"><KeyRound className="w-4 h-4" /> {t('Signing secret for {url}', { url: secret.forUrl })}</div>
          <p className="text-sm text-amber-900"><SentenceWith text={t('Copy it now — it will not be shown again. Your receiver uses it to check the {header} header.')} parts={{ header: <code>X-Autoura-Signature</code> }} /></p>
          <div className="flex gap-2">
            <code className="flex-1 px-3 py-2 bg-white border border-amber-200 rounded text-sm break-all">{secret.value}</code>
            <button className={smallBtn} onClick={() => navigator.clipboard?.writeText(secret.value).then(() => setNotice({ kind: 'success', text: t('Secret copied.') }))}>
              <Copy className="w-3.5 h-3.5" /> {t('Copy')}
            </button>
          </div>
          <button className="text-xs text-amber-900 underline" onClick={() => setSecret(null)}>{t('I have saved it')}</button>
        </div>
      )}

      {adding && (
        <div className="p-4 border border-gray-200 rounded-lg bg-white space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm space-y-1">
              <span className="text-gray-700">{t('Endpoint URL')}</span>
              <input className={inputCls} placeholder={t('https://yourcompany.com/hooks/autoura')} value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} />
            </label>
            <label className="text-sm space-y-1">
              <span className="text-gray-700">{t('Description (optional)')}</span>
              <input className={inputCls} placeholder={t('My Company — CRM sync')} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            </label>
          </div>
          <div className="space-y-3">
            <div className="text-sm text-gray-700">{t('Events to send')}</div>
            {groups.map(g => (
              <div key={g}>
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">{g}</div>
                <div className="grid gap-1 sm:grid-cols-2">
                  {catalogue.filter(c => c.group === g).map(c => (
                    <label key={c.type} className="flex items-start gap-2 text-sm p-1.5 rounded hover:bg-gray-50 cursor-pointer">
                      <input type="checkbox" className="mt-0.5" checked={form.events.includes(c.type)} onChange={() => toggleEvent(c.type)} />
                      <span><span className="text-gray-900">{t(c.label)}</span> <code className="text-xs text-gray-500">{c.type}</code><br /><span className="text-xs text-gray-500">{t(c.description)}</span></span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-2 justify-end">
            <button className={smallBtn} onClick={() => setAdding(false)}>{t('Cancel')}</button>
            <button onClick={create} disabled={busy === 'create' || !form.url || form.events.length === 0}
              className="px-3 py-1.5 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-40 inline-flex items-center gap-1.5">
              {busy === 'create' && <Loader2 className="w-3.5 h-3.5 animate-spin" />} {t('Add endpoint')}
            </button>
          </div>
        </div>
      )}

      {subs.length === 0 && !adding && (
        <div className="p-8 text-center text-sm text-gray-500 border border-dashed border-gray-300 rounded-lg">{t('No webhook endpoints yet.')}</div>
      )}

      <div className="space-y-3">
        {subs.map(s => {
          const badge = STATUS_BADGE[s.status]
          const list = deliveries[s.id]
          return (
            <div key={s.id} className="border border-gray-200 rounded-lg bg-white">
              <div className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-gray-900 break-all">{s.url}</div>
                    {s.description && <div className="text-sm text-gray-600">{s.description}</div>}
                  </div>
                  <span className={`px-2 py-0.5 text-xs rounded-full shrink-0 ${badge.cls}`}>{t(badge.label)}</span>
                </div>
                {s.status === 'disabled_failing' && s.disabled_reason && (
                  <div className="text-sm text-red-700">{t('Switched off: {reason}. Fix your receiver, then turn it back on — the events that waited are sent then.', { reason: t(s.disabled_reason) })}</div>
                )}
                <div className="flex flex-wrap gap-1">
                  {s.event_types.map(type => <span key={type} className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded">{labelOf(type)}</span>)}
                </div>
                <div className="text-xs text-gray-500">
                  {t('Last delivered {when}', { when: when(s.last_success_at) })} · {t('last failure {when}', { when: when(s.last_failure_at) })}
                  {s.consecutive_failures > 0 && ` · ${t('{count} failures in a row', { count: s.consecutive_failures })}`}
                  {s.previous_secret_expires_at && new Date(s.previous_secret_expires_at) > new Date() && ` · ${t('old secret still accepted until {when}', { when: when(s.previous_secret_expires_at) })}`}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button className={smallBtn} disabled={!!busy || !configured} onClick={async () => {
                    const json = await call(`test:${s.id}`, `/api/settings/webhooks/${s.id}/test`, { method: 'POST' }, '')
                    if (json) {
                      const r = json.data
                      setNotice(r.ok
                        ? { kind: 'success', text: t('Test delivered: HTTP {status} in {ms} ms.', { status: r.httpStatus, ms: r.durationMs }) }
                        : { kind: 'error', text: t('Test failed: {reason}', { reason: r.error ? t(r.error) : `HTTP ${r.httpStatus}` }) })
                    }
                  }}>
                    {busy === `test:${s.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />} {t('Send test event')}
                  </button>
                  {s.status === 'active' ? (
                    <button className={smallBtn} disabled={!!busy} onClick={async () => {
                      if (await call(`st:${s.id}`, `/api/settings/webhooks/${s.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'paused' }) }, t('Paused. Events wait until you resume it.'))) load()
                    }}><Pause className="w-3.5 h-3.5" /> {t('Pause')}</button>
                  ) : (
                    <button className={smallBtn} disabled={!!busy} onClick={async () => {
                      if (await call(`st:${s.id}`, `/api/settings/webhooks/${s.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'active' }) }, t('Turned on. Waiting events are being sent.'))) load()
                    }}><Play className="w-3.5 h-3.5" /> {s.status === 'paused' ? t('Resume') : t('Turn back on')}</button>
                  )}
                  <button className={smallBtn} disabled={!!busy || !configured} onClick={async () => {
                    const yes = await dialog.confirm({
                      title: t('Rotate the signing secret?'),
                      message: t('The old secret keeps working for 24 hours, so you can update your receiver without missing events.'),
                      confirmText: t('Rotate'), variant: 'warning',
                    })
                    if (!yes) return
                    const json = await call(`rot:${s.id}`, `/api/settings/webhooks/${s.id}/rotate`, { method: 'POST' }, '')
                    if (json) { setSecret({ forUrl: s.url, value: json.data.secret }); load() }
                  }}><KeyRound className="w-3.5 h-3.5" /> {t('Rotate secret')}</button>
                  <button className={smallBtn} onClick={() => toggleOpen(s.id)}>
                    {open === s.id ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />} {t('Deliveries')}
                  </button>
                  <button className={`${smallBtn} text-red-700`} disabled={!!busy} onClick={async () => {
                    const yes = await dialog.confirmDelete(s.url, t('Remove this endpoint? Events waiting for it are dropped.'))
                    if (yes && await call(`del:${s.id}`, `/api/settings/webhooks/${s.id}`, { method: 'DELETE' }, t('Endpoint removed.'))) load()
                  }}><Trash2 className="w-3.5 h-3.5" /> {t('Remove')}</button>
                </div>
              </div>

              {open === s.id && (
                <div className="border-t border-gray-100 p-4">
                  {list === 'loading' || list === undefined ? (
                    <div className="text-sm text-gray-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> {t('Loading…')}</div>
                  ) : list.length === 0 ? (
                    <div className="text-sm text-gray-500">{t('Nothing sent yet.')}</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead><tr className="text-left text-xs text-gray-500">
                          <th className="py-1 pr-3">{t('Event')}</th><th className="py-1 pr-3">{t('Status')}</th><th className="py-1 pr-3">{t('Tries')}</th><th className="py-1 pr-3">{t('Result')}</th><th className="py-1 pr-3">{t('When')}</th><th />
                        </tr></thead>
                        <tbody>
                          {list.map(d => (
                            <tr key={d.id} className="border-t border-gray-100 align-top">
                              <td className="py-1.5 pr-3">{labelOf(d.outbound_event_log?.event_type ?? '')}</td>
                              <td className="py-1.5 pr-3"><span className={`px-2 py-0.5 text-xs rounded-full ${DELIVERY_BADGE[d.status] ?? 'bg-gray-100'}`}>{t(DELIVERY_WORD[d.status] ?? d.status, undefined, 'delivery')}</span></td>
                              <td className="py-1.5 pr-3">{d.attempts}</td>
                              <td className="py-1.5 pr-3 text-xs text-gray-600 max-w-xs break-words">
                                {d.last_error ? t(d.last_error) : (d.last_http_status ? `HTTP ${d.last_http_status}${d.last_duration_ms != null ? ` · ${d.last_duration_ms} ms` : ''}` : '—')}
                                {d.status === 'failed' && <div className="text-gray-500">{t('next try {when}', { when: when(d.next_attempt_at) })}</div>}
                              </td>
                              <td className="py-1.5 pr-3 text-xs text-gray-600">{when(d.delivered_at ?? d.outbound_event_log?.occurred_at ?? d.created_at)}</td>
                              <td className="py-1.5">
                                {(d.status === 'failed' || d.status === 'dead' || d.status === 'delivered') && (
                                  <button className={smallBtn} disabled={!!busy} onClick={async () => {
                                    if (await call(`re:${d.id}`, `/api/settings/webhooks/${s.id}/deliveries`, { method: 'POST', body: JSON.stringify({ delivery_id: d.id }) }, t('Queued to send again.'))) loadDeliveries(s.id)
                                  }}><RotateCcw className="w-3 h-3" /> {t('Resend')}</button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <details className="text-sm text-gray-600 border border-gray-200 rounded-lg p-4 bg-gray-50">
        <summary className="cursor-pointer font-medium text-gray-800">{t('How to verify a delivery')}</summary>
        <div className="mt-2 space-y-2">
          <p><SentenceWith
            text={t('Each request has {header}. Compute HMAC-SHA256 of {signed} with your secret and compare it to any {v1} (there are two for 24 hours after a rotation). Refuse timestamps more than 5 minutes old.')}
            parts={{ header: <code>X-Autoura-Signature: t=&lt;unix&gt;,v1=&lt;hex&gt;</code>, signed: <code>{'`${t}.${rawBody}`'}</code>, v1: <code>v1</code> }}
          /></p>
          <p><SentenceWith
            text={t("Answer with any 2xx within 10 seconds. The same event can arrive more than once — skip ids ({header}, the body's {id}) you have already handled. Order is not guaranteed; the body's {sequence} only increases.")}
            parts={{ header: <code>X-Request-Id</code>, id: <code>id</code>, sequence: <code>sequence</code> }}
          /></p>
        </div>
      </details>
    </div>
  )
}
