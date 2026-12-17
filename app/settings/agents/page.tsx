'use client'

// ============================================
// Settings → AI agents
// ============================================
// A company's own AI agent ("My Company") gets a seat: a token with the
// permissions an admin ticks, used against /api/v1. Up to 2 per company, free,
// outside the people seats. Every call is logged here. Permissions can be
// changed later without removing the agent: every live token takes the new
// set from its next call. Migrations 479–481, docs/integrations/PLAN.md Part B.

import { useCallback, useEffect, useState } from 'react'
import {
  Activity, AlertCircle, Bot, Cpu, ShieldCheck, CheckCircle2, ChevronDown, ChevronRight, Copy, KeyRound, Loader2, Pause, Play, Plus, Trash2, X,
} from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'

interface ScopeEntry { scope: string; label: string; detail: string }
interface Preset { key: string; label: string; detail: string; scopes: string[] }
interface Token { id: string; prefix: string; scopes: string[]; expires_at: string; last_used_at: string | null; revoked_at: string | null; created_at: string }
interface Agent {
  id: string; name: string; description: string | null; preset: string | null; status: 'active' | 'suspended' | 'removed'; created_at: string; removed_at: string | null; tokens: Token[]
  /** Running in Autoura (migration 492). */
  runs_in_autoura?: boolean; scopes?: string[] | null; instructions?: string | null; daily_run_limit?: number
  month?: { runs: number; tokens: number }
}
interface RunsInfo { enabled: boolean; token_cap: number; tokens_this_month: number }
interface RunRow { id: string; task_id: string | null; task_title: string | null; trigger: string; status: string; steps: unknown[]; input_tokens: number; output_tokens: number; summary: string | null; error: string | null; started_at: string; ended_at: string | null }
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
  const [runsInfo, setRunsInfo] = useState<RunsInfo | null>(null)
  const [openRuns, setOpenRuns] = useState<string | null>(null)
  const [runRows, setRunRows] = useState<Record<string, RunRow[] | 'loading'>>({})
  // Changing an agent's permissions ('edit'), or choosing them for a new token
  // when the agent has no live one left ('token').
  const [editing, setEditing] = useState<{ agentId: string; mode: 'edit' | 'token'; preset: string; scopes: string[] } | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/settings/agents', { cache: 'no-store' })
      const json = await res.json()
      if (!json.success) throw new Error(json.error)
      setEnabled(json.data.enabled)
      setAgents(json.data.agents)
      setScopes(json.data.scopes)
      setPresets(json.data.presets)
      setMaxAgents(json.data.max_agents)
      setRunsInfo(json.data.runs ?? null)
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
    const res = await fetch(`/api/settings/agents/${id}/activity`, { cache: 'no-store' }).then(r => r.json()).catch(() => null)
    setActivity(a => ({ ...a, [id]: res?.success ? res.data.activity : [] }))
  }
  const toggleRuns = async (id: string) => {
    if (openRuns === id) return setOpenRuns(null)
    setOpenRuns(id)
    setRunRows(r => ({ ...r, [id]: 'loading' }))
    const res = await fetch(`/api/settings/agents/${id}/runs`, { cache: 'no-store' }).then(r => r.json()).catch(() => null)
    setRunRows(r => ({ ...r, [id]: res?.success ? res.data.runs : [] }))
  }
  const setCompanyRuns = async (on: boolean) => {
    const json = await call('company-runs', '/api/settings/agents', { method: 'PATCH', body: JSON.stringify({ runs_enabled: on }) },
      on ? 'Agents can now run in Autoura.' : 'Agent runs are switched off. Nothing runs until you switch them back on.')
    if (json) load()
  }
  const saveRunSettings = async (a: Agent, patch: Record<string, unknown>, ok: string) => {
    const json = await call(`run-${a.id}`, `/api/settings/agents/${a.id}`, { method: 'PATCH', body: JSON.stringify(patch) }, ok)
    if (json) load()
    return Boolean(json)
  }
  const toggleOpen = (id: string) => {
    if (open === id) return setOpen(null)
    setOpen(id)
    loadActivity(id)
  }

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

  const current = agents.filter(a => a.status !== 'removed')
  const removedAgents = agents.filter(a => a.status === 'removed')

  const scopeLabel = (s: string) => scopes.find(x => x.scope === s)?.label ?? s

  /** The permissions an agent works with now: its newest live token's, else its newest token's, else its set's. */
  const currentScopes = (a: Agent): string[] => {
    const newest = [...a.tokens].sort((x, y) => y.created_at.localeCompare(x.created_at))
    if (a.scopes?.length) return a.scopes
    return newest.find(tokenLive)?.scopes ?? newest[0]?.scopes ?? presets.find(p => p.key === a.preset)?.scopes ?? []
  }

  const openEditor = (a: Agent, mode: 'edit' | 'token') =>
    setEditing({ agentId: a.id, mode, preset: a.preset ?? '', scopes: [...currentScopes(a)] })

  const saveEditor = async (a: Agent) => {
    if (!editing) return
    if (editing.mode === 'token') {
      const json = await call(`token-${a.id}`, `/api/settings/agents/${a.id}/tokens`, { method: 'POST', body: JSON.stringify({ scopes: editing.scopes }) }, '')
      if (!json) return
      setShownToken({ forName: a.name, value: json.data.token })
      setEditing(null)
      load()
      return
    }
    const before = currentScopes(a)
    const added = editing.scopes.filter(s => !before.includes(s))
    const removed = before.filter(s => !editing.scopes.includes(s))
    if (added.length === 0 && removed.length === 0) { setEditing(null); return }
    const lines = [
      added.length ? `Adds: ${added.map(scopeLabel).join(', ')}.` : '',
      removed.length ? `Removes: ${removed.map(scopeLabel).join(', ')}.` : '',
      'Every live token of this agent takes the new permissions from its next call.',
    ].filter(Boolean)
    const ok = await dialog.confirm({ title: `Change ${a.name}'s permissions?`, message: lines.join(' '), confirmText: 'Save permissions' })
    if (!ok) return
    const json = await call(`perms-${a.id}`, `/api/settings/agents/${a.id}`, {
      method: 'PATCH', body: JSON.stringify({ scopes: editing.scopes, preset: editing.preset || null }),
    }, `${a.name}'s permissions are saved. They apply from its next call.`)
    if (!json) return
    setEditing(null)
    load()
  }

  const newToken = async (a: Agent) => {
    const live = a.tokens.find(tokenLive)
    if (!live) return openEditor(a, 'token')
    const wanted = live.scopes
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
      message: 'Its tokens stop working at once and its seat is freed. It stays under Removed agents, with its activity, for 90 days.',
      confirmText: 'Remove', variant: 'danger',
    })
    if (!ok) return
    if (await call(`remove-${a.id}`, `/api/settings/agents/${a.id}`, { method: 'DELETE' }, `${a.name} removed.`)) load()
  }

  if (state === 'loading') return <div className="p-8 flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> Loading agents…</div>
  if (state === 'failed') return <div className="p-8 text-red-700">Could not load your AI agents. Only owners and admins can open this page.</div>

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2"><Bot className="w-6 h-6" /> AI agents</h1>
          <p className="text-sm text-gray-600 mt-1 max-w-2xl">
            Give your own AI agent a seat. It gets a token with the permissions you choose and reads your leads, quotes, bookings and
            payments through <code>/api/v1</code>, only for your company. With write permissions it can add leads and notes, draft
            replies for you to approve, and move bookings on, but it never deletes anything or sends a message itself. Every call it makes is logged here.
            Autoura can also run the agent for you on the tasks of the seat it holds: switch on <strong>Runs in Autoura</strong> and give it instructions.
            Up to {maxAgents} agents, free, and they don&apos;t use your plan&apos;s user seats.
          </p>
        </div>
        {enabled && !adding && current.length < maxAgents && (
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
          <PermissionPicker presets={presets} scopes={scopes} value={{ preset: form.preset, scopes: form.scopes }}
            onChange={v => setForm(f => ({ ...f, ...v }))} />
          <div className="flex justify-end gap-2">
            <button className={smallBtn} onClick={() => setAdding(false)}>Cancel</button>
            <button onClick={create} disabled={busy === 'create' || !form.name.trim() || form.scopes.length === 0}
              className="px-3 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 inline-flex items-center gap-1.5 disabled:opacity-40">
              {busy === 'create' && <Loader2 className="w-4 h-4 animate-spin" />} Add agent
            </button>
          </div>
        </div>
      )}

      {enabled && runsInfo && (
        <div className="p-4 border border-gray-200 rounded-lg bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <div className="font-medium text-gray-900 flex items-center gap-2"><Cpu className="w-4 h-4" /> Run agents in Autoura</div>
            <div className="text-gray-600 max-w-xl">
              Autoura wakes an agent when a task lands on it, and follows up once a day. It drafts and proposes; a person approves anything a client or supplier sees.
              Switching this off stops every run at once. Your own keys keep working.
            </div>
            <div className="text-xs text-gray-500 mt-1">
              This month: {formatTokens(runsInfo.tokens_this_month)} of {formatTokens(runsInfo.token_cap)} AI tokens used. Runs stop when the allowance is used.
            </div>
          </div>
          <button onClick={() => setCompanyRuns(!runsInfo.enabled)} disabled={busy !== null}
            className={`px-3 py-2 text-sm rounded-lg inline-flex items-center gap-1.5 ${runsInfo.enabled ? 'border border-gray-300 text-gray-800 hover:bg-gray-50' : 'bg-primary-600 text-white hover:bg-primary-700'}`}>
            {busy === 'company-runs' && <Loader2 className="w-4 h-4 animate-spin" />}
            {runsInfo.enabled ? 'On · switch off' : 'Switch on'}
          </button>
        </div>
      )}

      {enabled && current.length === 0 && !adding && (
        <div className="p-6 text-center text-sm text-gray-500 border border-dashed border-gray-300 rounded-lg">No AI agents yet.</div>
      )}

      {current.map(a => {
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
                <button className={smallBtn} disabled={busy !== null || editing?.agentId === a.id} onClick={() => openEditor(a, 'edit')}><ShieldCheck className="w-3.5 h-3.5" /> Permissions</button>
                <button className={smallBtn} disabled={busy !== null || editing?.agentId === a.id} onClick={() => newToken(a)}><KeyRound className="w-3.5 h-3.5" /> New token</button>
                <button className={smallBtn} onClick={() => toggleRuns(a.id)}>
                  {openRuns === a.id ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />} <Cpu className="w-3.5 h-3.5" /> Runs
                </button>
                {a.status === 'active'
                  ? <button className={smallBtn} disabled={busy !== null} onClick={() => setStatus(a, 'suspended')}><Pause className="w-3.5 h-3.5" /> Suspend</button>
                  : <button className={smallBtn} disabled={busy !== null} onClick={() => setStatus(a, 'active')}><Play className="w-3.5 h-3.5" /> Resume</button>}
                <button className={smallBtn} onClick={() => toggleOpen(a.id)}>
                  {open === a.id ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />} <Activity className="w-3.5 h-3.5" /> Activity
                </button>
                <button className={`${smallBtn} text-red-700`} disabled={busy !== null} onClick={() => remove(a)}><Trash2 className="w-3.5 h-3.5" /> Remove</button>
              </div>
            </div>

            {editing?.agentId === a.id && (
              <div className="p-3 border border-primary-200 bg-primary-50/40 rounded-lg space-y-3">
                <div className="text-sm font-medium text-gray-900">
                  {editing.mode === 'edit' ? 'Change permissions' : 'Permissions for the new token'}
                </div>
                <PermissionPicker presets={presets} scopes={scopes} value={{ preset: editing.preset, scopes: editing.scopes }}
                  onChange={v => setEditing(e => (e ? { ...e, ...v } : e))} />
                {editing.mode === 'edit' && (
                  <p className="text-xs text-gray-600">The agent keeps these permissions: its runs in Autoura use them, and every live token takes them from its next call. Revoked and expired tokens keep what they had.</p>
                )}
                <div className="flex justify-end gap-2">
                  <button className={smallBtn} onClick={() => setEditing(null)}>Cancel</button>
                  <button onClick={() => saveEditor(a)} disabled={busy !== null || editing.scopes.length === 0}
                    className="px-3 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 inline-flex items-center gap-1.5 disabled:opacity-40">
                    {(busy === `perms-${a.id}` || busy === `token-${a.id}`) && <Loader2 className="w-4 h-4 animate-spin" />}
                    {editing.mode === 'edit' ? 'Save permissions' : 'Make token'}
                  </button>
                </div>
              </div>
            )}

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
              {live.length === 0 && a.tokens.length > 0 && <div className="text-xs text-amber-800">No live token: this agent can&apos;t call the API until you make a new one. <strong>New token</strong> lets you choose its permissions.</div>}
            </div>

            <RunSettings agent={a} busy={busy === `run-${a.id}`} companyOn={Boolean(runsInfo?.enabled)} onSave={(patch, ok) => saveRunSettings(a, patch, ok)} />
            {openRuns === a.id && <RunList rows={runRows[a.id]} />}
            {open === a.id && <ActivityList rows={activity[a.id]} />}
          </div>
        )
      })}

      {removedAgents.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-gray-700">Removed agents</h2>
          <p className="text-xs text-gray-500">
            They can no longer call the API and don&apos;t hold a seat. Their activity stays here for 90 days, then they are dropped.
          </p>
          {removedAgents.map(a => (
            <div key={a.id} className="p-3 border border-gray-200 rounded-lg bg-gray-50 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm text-gray-700">
                  <span className="font-medium">{a.name}</span>
                  <span className="text-xs text-gray-500"> · removed {when(a.removed_at)}</span>
                </div>
                <button className={smallBtn} onClick={() => toggleOpen(a.id)}>
                  {open === a.id ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />} <Activity className="w-3.5 h-3.5" /> Activity
                </button>
              </div>
              {open === a.id && <ActivityList rows={activity[a.id]} />}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** An agent's last 100 calls, newest first. */
const formatTokens = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `${Math.round(n / 1_000)}k` : String(n))

const TRIGGER: Record<string, string> = { run_now: 'Run now', 'task.assigned': 'New task', follow_up: 'Follow-up', 'supplier.replied': 'Supplier replied' }
const RUN_STATUS: Record<string, { label: string; cls: string }> = {
  running: { label: 'Working', cls: 'text-primary-700' },
  finished: { label: 'Finished', cls: 'text-green-700' },
  handed_back: { label: 'Handed back', cls: 'text-amber-700' },
  stopped: { label: 'Stopped', cls: 'text-amber-700' },
  failed: { label: 'Failed', cls: 'text-red-700' },
}

/** The agent's switch, daily limit and instructions for its runs in Autoura. */
function RunSettings({ agent, busy, companyOn, onSave }: {
  agent: Agent; busy: boolean; companyOn: boolean
  onSave: (patch: Record<string, unknown>, ok: string) => Promise<boolean>
}) {
  const [text, setText] = useState(agent.instructions ?? '')
  const [limit, setLimit] = useState(String(agent.daily_run_limit ?? 30))
  useEffect(() => { setText(agent.instructions ?? ''); setLimit(String(agent.daily_run_limit ?? 30)) }, [agent.instructions, agent.daily_run_limit])
  const on = Boolean(agent.runs_in_autoura)
  const changed = text.trim() !== (agent.instructions ?? '') || Number(limit) !== (agent.daily_run_limit ?? 30)
  return (
    <div className="border-t border-gray-100 pt-3 space-y-2">
      <label className="flex items-center gap-2 text-sm text-gray-800">
        <input type="checkbox" checked={on} disabled={busy || agent.status !== 'active'}
          onChange={e => onSave({ runs_in_autoura: e.target.checked }, e.target.checked ? `${agent.name} now runs in Autoura.` : `${agent.name} no longer runs in Autoura.`)} />
        Runs in Autoura
        {on && !companyOn && <span className="text-xs text-amber-700">(switched off for the company above)</span>}
        {agent.month && agent.month.runs > 0 && <span className="text-xs text-gray-500">· {agent.month.runs} run{agent.month.runs === 1 ? '' : 's'}, {formatTokens(agent.month.tokens)} tokens this month</span>}
      </label>
      {on && (
        <div className="space-y-2">
          <label className="block text-sm space-y-1">
            <span className="text-gray-700">Instructions, in your own words</span>
            <textarea className={inputCls} rows={4} maxLength={4000} value={text} onChange={e => setText(e.target.value)}
              placeholder="e.g. Ask our usual hotels first. Leave anything about refunds to a person." />
          </label>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <label className="text-sm space-y-1">
              <span className="text-gray-700">Most runs a day</span>
              <input className={`${inputCls} w-24`} type="number" min={1} max={200} value={limit} onChange={e => setLimit(e.target.value)} />
            </label>
            <button disabled={busy || !changed} onClick={() => onSave({ instructions: text, daily_run_limit: Number(limit) }, 'Saved.')}
              className="px-3 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 inline-flex items-center gap-1.5 disabled:opacity-40">
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Save
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function RunList({ rows }: { rows: RunRow[] | 'loading' | undefined }) {
  return (
    <div className="border-t border-gray-100 pt-3">
      {rows === 'loading' && <div className="text-xs text-gray-500 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Loading…</div>}
      {Array.isArray(rows) && rows.length === 0 && <div className="text-xs text-gray-500">No runs yet.</div>}
      {Array.isArray(rows) && rows.length > 0 && (
        <table className="w-full text-xs">
          <thead className="text-gray-500 text-left"><tr><th className="py-1">When</th><th>Task</th><th>Why</th><th>Result</th><th>Steps</th><th>Tokens</th></tr></thead>
          <tbody>
            {rows.map(r => {
              const st = RUN_STATUS[r.status] ?? { label: r.status, cls: 'text-gray-700' }
              return (
                <tr key={r.id} className="border-t border-gray-50 align-top">
                  <td className="py-1 pr-2 whitespace-nowrap">{when(r.started_at)}</td>
                  <td className="pr-2">{r.task_title ?? '—'}</td>
                  <td className="pr-2 whitespace-nowrap">{TRIGGER[r.trigger] ?? r.trigger}</td>
                  <td className="pr-2"><span className={st.cls}>{st.label}</span>{(r.summary || r.error) && <div className="text-gray-600">{r.summary ?? r.error}</div>}</td>
                  <td className="pr-2">{Array.isArray(r.steps) ? r.steps.length : 0}</td>
                  <td>{formatTokens(r.input_tokens + r.output_tokens)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}

function ActivityList({ rows }: { rows: ActivityRow[] | 'loading' | undefined }) {
  return (
    <div className="border-t border-gray-100 pt-3">
      {rows === 'loading' && <div className="text-xs text-gray-500 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Loading…</div>}
      {Array.isArray(rows) && rows.length === 0 && <div className="text-xs text-gray-500">No calls yet.</div>}
      {Array.isArray(rows) && rows.length > 0 && (
        <table className="w-full text-xs">
          <thead className="text-gray-500 text-left"><tr><th className="py-1">When</th><th>Call</th><th>Permission</th><th>Result</th><th>Records</th></tr></thead>
          <tbody>
            {rows.map(r => (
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
  )
}

/** The ready-made sets and the permission checkboxes: adding an agent, changing its permissions, a new token. */
function PermissionPicker({ presets, scopes, value, onChange }: {
  presets: Preset[]
  scopes: ScopeEntry[]
  value: { preset: string; scopes: string[] }
  onChange: (v: { preset: string; scopes: string[] }) => void
}) {
  const pick = (key: string) => {
    const p = presets.find(x => x.key === key)
    onChange({ preset: key, scopes: p ? [...p.scopes] : value.scopes })
  }
  const toggle = (s: string) =>
    onChange({ preset: '', scopes: value.scopes.includes(s) ? value.scopes.filter(x => x !== s) : [...value.scopes, s] })
  return (
    <>
      <div className="space-y-2">
        <div className="text-sm text-gray-700">Start from a ready-made set</div>
        <div className="grid gap-2 sm:grid-cols-3">
          {presets.map(p => (
            <button key={p.key} type="button" onClick={() => pick(p.key)}
              className={`text-left p-3 rounded-lg border text-sm ${value.preset === p.key ? 'border-primary-500 bg-primary-50' : 'border-gray-200 bg-white hover:bg-gray-50'}`}>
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
              <input type="checkbox" className="mt-1" checked={value.scopes.includes(s.scope)} onChange={() => toggle(s.scope)} />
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
    </>
  )
}
