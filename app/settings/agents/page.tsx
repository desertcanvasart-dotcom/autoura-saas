'use client'

// ============================================
// Settings → AI agents
// ============================================
// A company's own AI agent ("My Company") gets a seat: a token with a fixed
// set of read permissions, used against /api/v1. Up to 2 per company, free,
// outside the people seats. Every call is logged here. Migration 479,
// docs/integrations/PLAN.md Part B.

import { useCallback, useEffect, useState } from 'react'
import {
  Activity, AlertCircle, Bot, CheckCircle2, ChevronDown, ChevronRight, Copy, KeyRound, Loader2, Pause, Play, Plus, Trash2, X,
} from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'

interface ScopeEntry { scope: string; label: string; detail: string }
interface Preset { key: string; label: string; detail: string; scopes: string[] }
interface Token { id: string; prefix: string; scopes: string[]; expires_at: string; last_used_at: string | null; revoked_at: string | null; created_at: string }
interface Agent { id: string; name: string; description: string | null; preset: string | null; status: 'active' | 'suspended'; created_at: string; tokens: Token[] }
interface ActivityRow { id: number; method: string; route: string; scope: string | null; status: number; record_ids: string[] | null; duration_ms: number | null; at: string }
interface Notice { kind: 'success' | 'error'; text: string }

const inputCls = 'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent'
const smallBtn = 'px-2.5 py-1.5 text-xs text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 inline-flex items-center gap-1 disabled:opacity-40'
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '—')
const tokenLive = (t: Token) => !t.revoked_at && new Date(t.expires_at).getTime() > Date.now()

export default function AgentsPage() {
  const dialog = useConfirmDialog()
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [enabled, setEnabled] = useState(false)
  const [agents, setAgents] = useState<Agent[]>([])
  const [scopes, setScopes] = useState<ScopeEntry[]>([])
  const [presets, setPresets] = useState<Preset[]>([])
  const [maxAgents, setMaxAgents] = useState(2)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState<{ name: string; description: string; preset: string; scopes: string[] }>({ name: '', description: '', preset: '', scopes: [] })
  const [shownToken, setShownToken] = useState<{ forName: string; value: string } | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [activity, setActivity] = useState<Record<string, ActivityRow[] | 'loading'>>({})

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/settings/agents')
      const json = await res.json()
      if (!json.success) throw new Error(json.error)
      setEnabled(json.data.enabled)
      setAgents(json.data.agents)
      setScopes(json.data.scopes)
      setPresets(json.data.presets)
      setMaxAgents(json.data.max_agents)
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
      if (!res.ok || !json.success) throw new Error(json.error || `HTTP ${res.status}`)
      if (ok) setNotice({ kind: 'success', text: ok })
      return json
    } catch (e) {
      setNotice({ kind: 'error', text: e instanceof Error ? e.message : String(e) })
      return null
    } finally {
      setBusy(null)
    }
  }

  const loadActivity = async (id: string) => {
    setActivity(a => ({ ...a, [id]: 'loading' }))
    const res = await fetch(`/api/settings/agents/${id}/activity`).then(r => r.json()).catch(() => null)
    setActivity(a => ({ ...a, [id]: res?.success ? res.data.activity : [] }))
  }
  const toggleOpen = (id: string) => {
    if (open === id) return setOpen(null)
    setOpen(id)
    loadActivity(id)
  }

  const pickPreset = (key: string) => {
    const p = presets.find(x => x.key === key)
    setForm(f => ({ ...f, preset: key, scopes: p ? [...p.scopes] : f.scopes }))
  }
  const toggleScope = (s: string) =>
    setForm(f => ({ ...f, preset: '', scopes: f.scopes.includes(s) ? f.scopes.filter(x => x !== s) : [...f.scopes, s] }))

  const create = async () => {
    const json = await call('create', '/api/settings/agents', {
      method: 'POST',
      body: JSON.stringify({ name: form.name, description: form.description, preset: form.preset || null, scopes: form.scopes }),
    }, '')
    if (!json) return
    setShownToken({ forName: json.data.agent.name, value: json.data.token })
    setForm({ name: '', description: '', preset: '', scopes: [] })
    setAdding(false)
    load()
  }

  const newToken = async (a: Agent) => {
    const live = a.tokens.find(tokenLive)
    const wanted = live?.scopes ?? presets.find(p => p.key === a.preset)?.scopes ?? []
    const json = await call(`token-${a.id}`, `/api/settings/agents/${a.id}/tokens`, { method: 'POST', body: JSON.stringify({ scopes: wanted }) }, '')
    if (!json) return
    setShownToken({ forName: a.name, value: json.data.token })
    load()
  }

  const revoke = async (a: Agent, t: Token) => {
    const ok = await dialog.confirm({
      title: `Revoke aut_agent_${t.prefix}_…?`,
      message: `${a.name} can no longer use this token. Its next call is refused.`,
      confirmText: 'Revoke', variant: 'danger',
    })
    if (!ok) return
    if (await call(`revoke-${t.id}`, `/api/settings/agents/${a.id}/tokens/${t.id}`, { method: 'DELETE' }, 'Token revoked.')) load()
  }

  const setStatus = async (a: Agent, status: Agent['status']) => {
    if (await call(`status-${a.id}`, `/api/settings/agents/${a.id}`, { method: 'PATCH', body: JSON.stringify({ status }) },
      status === 'suspended' ? `${a.name} is suspended. Its tokens are refused until you resume it.` : `${a.name} is active again.`)) load()
  }

  const remove = async (a: Agent) => {
    const ok = await dialog.confirm({
      title: `Remove ${a.name}?`,
      message: 'Its tokens stop working at once, and the agent and its seat are deleted. The activity log is kept for 90 days.',
      confirmText: 'Remove', variant: 'danger',
    })
    if (!ok) return
    if (await call(`remove-${a.id}`, `/api/settings/agents/${a.id}`, { method: 'DELETE' }, `${a.name} removed.`)) load()
  }

  const scopeLabel = (s: string) => scopes.find(x => x.scope === s)?.label ?? s

  if (state === 'loading') return <div className="p-8 flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> Loading agents…</div>
  if (state === 'failed') return <div className="p-8 text-red-700">Could not load your AI agents. Only owners and admins can open this page.</div>

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2"><Bot className="w-6 h-6" /> AI agents</h1>
          <p className="text-sm text-gray-600 mt-1 max-w-2xl">
            Give your own AI agent a seat. It gets a token with the permissions you choose and reads your leads, quotes, bookings and
            payments through <code>/api/v1</code>, only for your company. With write permissions it can add leads and notes, draft
            replies for you to approve, and move bookings on, but it never deletes anything or sends a message itself. Every call it makes is logged here.
            Up to {maxAgents} agents, free, and they don&apos;t use your plan&apos;s user seats.
          </p>
        </div>
        {enabled && !adding && agents.length < maxAgents && (
          <button onClick={() => setAdding(true)} className="px-3 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 inline-flex items-center gap-1.5 shrink-0">
            <Plus className="w-4 h-4" /> Add agent
          </button>
        )}
      </div>

      {!enabled && (
        <div className="p-3 rounded-lg bg-amber-50 text-amber-900 text-sm flex gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" /> AI agents are not switched on for your company yet. Ask your Autoura administrator.
        </div>
      )}

      {notice && (
        <div className={`p-3 rounded-lg text-sm flex items-start gap-2 ${notice.kind === 'success' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {notice.kind === 'success' ? <CheckCircle2 className="w-4 h-4 mt-0.5" /> : <AlertCircle className="w-4 h-4 mt-0.5" />}
          <span className="flex-1">{notice.text}</span>
          <button onClick={() => setNotice(null)} aria-label="Dismiss"><X className="w-4 h-4" /></button>
        </div>
      )}

      {shownToken && (
        <div className="p-4 rounded-lg border-2 border-amber-300 bg-amber-50 space-y-2">
          <div className="font-medium text-amber-900 flex items-center gap-2"><KeyRound className="w-4 h-4" /> Token for {shownToken.forName}</div>
          <p className="text-sm text-amber-900">
            Copy it now — it will not be shown again. Your agent sends it as <code>Authorization: Bearer …</code>. It expires in 90 days.
          </p>
          <div className="flex gap-2">
            <code className="flex-1 px-3 py-2 bg-white border border-amber-200 rounded text-sm break-all">{shownToken.value}</code>
            <button className={smallBtn} onClick={() => navigator.clipboard?.writeText(shownToken.value).then(() => setNotice({ kind: 'success', text: 'Token copied.' }))}>
              <Copy className="w-3.5 h-3.5" /> Copy
            </button>
          </div>
          <button className="text-xs text-amber-900 underline" onClick={() => setShownToken(null)}>I have saved it</button>
        </div>
      )}

      {adding && (
        <div className="p-4 border border-gray-200 rounded-lg bg-white space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm space-y-1">
              <span className="text-gray-700">Name</span>
              <input className={inputCls} placeholder="My Company — CX agent" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className="text-sm space-y-1">
              <span className="text-gray-700">What it does (optional)</span>
              <input className={inputCls} placeholder="Follows new leads and accepted quotes" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            </label>
          </div>
          <div className="space-y-2">
            <div className="text-sm text-gray-700">Start from a ready-made set</div>
            <div className="grid gap-2 sm:grid-cols-3">
              {presets.map(p => (
                <button key={p.key} type="button" onClick={() => pickPreset(p.key)}
                  className={`text-left p-3 rounded-lg border text-sm ${form.preset === p.key ? 'border-primary-500 bg-primary-50' : 'border-gray-200 hover:bg-gray-50'}`}>
                  <div className="font-medium text-gray-900">{p.label}</div>
                  <div className="text-xs text-gray-600 mt-0.5">{p.detail}</div>
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <div className="text-sm text-gray-700">Permissions</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {scopes.map(s => (
                <label key={s.scope} className="flex items-start gap-2 text-sm p-2 rounded hover:bg-gray-50">
                  <input type="checkbox" className="mt-1" checked={form.scopes.includes(s.scope)} onChange={() => toggleScope(s.scope)} />
                  <span>
                    <span className="text-gray-900">{s.label}</span> <code className="text-xs text-gray-500">{s.scope}</code>
                    <span className="block text-xs text-gray-600">{s.detail}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="text-xs text-gray-500">
              Permissions that change data are marked by their wording (change, edit, close, record, run, draft). Every change is
              stamped with this agent and logged; an agent never deletes anything or sends to a customer.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button className={smallBtn} onClick={() => setAdding(false)}>Cancel</button>
            <button onClick={create} disabled={busy === 'create' || !form.name.trim() || form.scopes.length === 0}
              className="px-3 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 inline-flex items-center gap-1.5 disabled:opacity-40">
              {busy === 'create' && <Loader2 className="w-4 h-4 animate-spin" />} Add agent
            </button>
          </div>
        </div>
      )}

      {enabled && agents.length === 0 && !adding && (
        <div className="p-6 text-center text-sm text-gray-500 border border-dashed border-gray-300 rounded-lg">No AI agents yet.</div>
      )}

      {agents.map(a => {
        const live = a.tokens.filter(tokenLive)
        return (
          <div key={a.id} className="p-4 border border-gray-200 rounded-lg bg-white space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-medium text-gray-900 flex items-center gap-2">
                  {a.name}
                  <span className={`text-xs px-2 py-0.5 rounded-full ${a.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'}`}>
                    {a.status === 'active' ? 'Active' : 'Suspended'}
                  </span>
                </div>
                {a.description && <div className="text-sm text-gray-600">{a.description}</div>}
              </div>
              <div className="flex flex-wrap gap-1.5 justify-end">
                <button className={smallBtn} disabled={busy !== null} onClick={() => newToken(a)}><KeyRound className="w-3.5 h-3.5" /> New token</button>
                {a.status === 'active'
                  ? <button className={smallBtn} disabled={busy !== null} onClick={() => setStatus(a, 'suspended')}><Pause className="w-3.5 h-3.5" /> Suspend</button>
                  : <button className={smallBtn} disabled={busy !== null} onClick={() => setStatus(a, 'active')}><Play className="w-3.5 h-3.5" /> Resume</button>}
                <button className={smallBtn} onClick={() => toggleOpen(a.id)}>
                  {open === a.id ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />} <Activity className="w-3.5 h-3.5" /> Activity
                </button>
                <button className={`${smallBtn} text-red-700`} disabled={busy !== null} onClick={() => remove(a)}><Trash2 className="w-3.5 h-3.5" /> Remove</button>
              </div>
            </div>

            <div className="space-y-1.5">
              {a.tokens.length === 0 && <div className="text-xs text-gray-500">No tokens.</div>}
              {a.tokens.map(t => (
                <div key={t.id} className={`text-xs flex flex-wrap items-center gap-x-3 gap-y-1 ${tokenLive(t) ? 'text-gray-700' : 'text-gray-400 line-through'}`}>
                  <code>aut_agent_{t.prefix}_…</code>
                  <span>{t.scopes.map(scopeLabel).join(' · ')}</span>
                  <span>last used {when(t.last_used_at)}</span>
                  <span>{t.revoked_at ? `revoked ${when(t.revoked_at)}` : `expires ${new Date(t.expires_at).toLocaleDateString()}`}</span>
                  {tokenLive(t) && <button className="underline text-red-700" disabled={busy !== null} onClick={() => revoke(a, t)}>Revoke</button>}
                </div>
              ))}
              {live.length === 0 && a.tokens.length > 0 && <div className="text-xs text-amber-800">No live token: this agent can&apos;t call the API until you make a new one.</div>}
            </div>

            {open === a.id && (
              <div className="border-t border-gray-100 pt-3">
                {activity[a.id] === 'loading' && <div className="text-xs text-gray-500 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Loading…</div>}
                {Array.isArray(activity[a.id]) && (activity[a.id] as ActivityRow[]).length === 0 && <div className="text-xs text-gray-500">No calls yet.</div>}
                {Array.isArray(activity[a.id]) && (activity[a.id] as ActivityRow[]).length > 0 && (
                  <table className="w-full text-xs">
                    <thead className="text-gray-500 text-left"><tr><th className="py-1">When</th><th>Call</th><th>Permission</th><th>Result</th><th>Records</th></tr></thead>
                    <tbody>
                      {(activity[a.id] as ActivityRow[]).map(r => (
                        <tr key={r.id} className="border-t border-gray-50">
                          <td className="py-1 pr-2 whitespace-nowrap">{when(r.at)}</td>
                          <td className="pr-2"><code>{r.method} {r.route}</code></td>
                          <td className="pr-2">{r.scope ?? '—'}</td>
                          <td className={`pr-2 ${r.status < 300 ? 'text-green-700' : 'text-red-700'}`}>{r.status}{r.duration_ms != null ? ` · ${r.duration_ms} ms` : ''}</td>
                          <td>{r.record_ids?.length ?? 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
