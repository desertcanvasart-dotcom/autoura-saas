'use client'

// ============================================
// Settings → Seats (My Company)
// ============================================
// A seat is a named job inside a department ("Reservations desk"), held by
// one person or one AI agent, or vacant. The seat that gets a department's
// generated tasks hands them to its holder. Changing the holder can move the
// seat's open tasks too. Migration 489, docs/integrations/SEATS-AND-TASKS.md.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, Armchair, Bot, CheckCircle2, Loader2, Pencil, Plus, Trash2, User, X } from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface Department { id: string; name: string; is_active: boolean | null }
interface Person { id: string; name: string; is_active: boolean | null }
interface AgentRow { id: string; name: string; status: 'active' | 'suspended' }
interface Seat {
  id: string; department_id: string; name: string; description: string | null
  holder_member_id: string | null; holder_agent_id: string | null
  backup_member_id?: string | null
  takes_generated: boolean; takes_trip_checks?: boolean; takes_enquiries?: boolean; takes_past_clients?: boolean; sort_order: number; open_tasks: number
}
interface Notice { kind: 'success' | 'error'; text: string }
type HolderValue = string // '' = vacant, 'p:<id>' = person, 'a:<id>' = agent

const inputCls = 'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent'
const smallBtn = 'px-2.5 py-1.5 text-xs text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 inline-flex items-center gap-1 disabled:opacity-40'

const holderValue = (s: Pick<Seat, 'holder_member_id' | 'holder_agent_id'>): HolderValue =>
  s.holder_member_id ? `p:${s.holder_member_id}` : s.holder_agent_id ? `a:${s.holder_agent_id}` : ''
const holderBody = (v: HolderValue) =>
  v.startsWith('p:') ? { kind: 'person', id: v.slice(2) } : v.startsWith('a:') ? { kind: 'agent', id: v.slice(2) } : { kind: 'vacant' }

export default function SeatsPage() {
  const { tn } = useI18n()
  const { t } = useI18n()
  const dialog = useConfirmDialog()
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [enabled, setEnabled] = useState(false)
  const [departments, setDepartments] = useState<Department[]>([])
  const [seats, setSeats] = useState<Seat[]>([])
  const [people, setPeople] = useState<Person[]>([])
  const [agents, setAgents] = useState<AgentRow[]>([])
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [adding, setAdding] = useState<{ departmentId: string; name: string; holder: HolderValue } | null>(null)
  const [renaming, setRenaming] = useState<{ id: string; name: string; description: string } | null>(null)
  // A holder change waiting for "move its open tasks too?"
  const [pending, setPending] = useState<{ seat: Seat; holder: HolderValue } | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/settings/seats', { cache: 'no-store' })
      const json = await res.json()
      if (!json.success) throw new Error(json.error)
      setEnabled(json.data.enabled)
      if (json.data.enabled) {
        setDepartments(json.data.departments)
        setSeats(json.data.seats)
        setPeople(json.data.people)
        setAgents(json.data.agents)
      }
      setState('ready')
    } catch {
      setState('failed')
    }
  }, [])
  useEffect(() => { load() }, [load])

  const holderLabel = useCallback((v: HolderValue) => {
    if (v.startsWith('p:')) return people.find(p => p.id === v.slice(2))?.name ?? t('someone')
    if (v.startsWith('a:')) return agents.find(a => a.id === v.slice(2))?.name ?? t('an agent')
    return t('nobody')
  }, [people, agents, t])

  const send = async (key: string, url: string, method: string, body?: unknown): Promise<{ ok: boolean; data?: Record<string, unknown> }> => {
    setBusy(key)
    setNotice(null)
    try {
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
      const json = await res.json()
      if (!json.success) { setNotice({ kind: 'error', text: t(json.error || 'That did not work.') }); return { ok: false } }
      return { ok: true, data: json.data }
    } catch {
      setNotice({ kind: 'error', text: t('Could not reach the server. Try again.') })
      return { ok: false }
    } finally {
      setBusy(null)
    }
  }

  const create = async () => {
    if (!adding) return
    const r = await send('create', '/api/settings/seats', 'POST', {
      department_id: adding.departmentId, name: adding.name, holder: holderBody(adding.holder),
      takes_generated: !seats.some(s => s.department_id === adding.departmentId && s.takes_generated),
      sort_order: seats.filter(s => s.department_id === adding.departmentId).length,
    })
    if (r.ok) { setAdding(null); setNotice({ kind: 'success', text: t('Seat “{name}” added.', { name: adding.name.trim() }) }); load() }
  }

  const changeHolder = async (seat: Seat, holder: HolderValue, move: boolean) => {
    setPending(null)
    const r = await send(seat.id, `/api/settings/seats/${seat.id}`, 'PATCH', { holder: holderBody(holder), move_open_tasks: move })
    if (!r.ok) return
    const moved = Number(r.data?.moved ?? 0)
    const moveError = r.data?.move_error as string | undefined
    setNotice(moveError
      ? { kind: 'error', text: t('{seat} is now held by {holder}, but its open tasks could not be moved: {reason}', { seat: seat.name, holder: holderLabel(holder), reason: t(moveError) }) }
      : { kind: 'success', text: [t('{seat} is now held by {holder}.', { seat: seat.name, holder: holderLabel(holder) }), moved ? tn(moved, { one: '{count} open task moved.', other: '{count} open tasks moved.' }) : ''].filter(Boolean).join(' ') })
    load()
  }

  const pickHolder = (seat: Seat, holder: HolderValue) => {
    if (holder === holderValue(seat)) return
    if (seat.open_tasks > 0) setPending({ seat, holder })
    else changeHolder(seat, holder, true)
  }

  const setGenerated = async (seat: Seat, on: boolean) => {
    const r = await send(seat.id, `/api/settings/seats/${seat.id}`, 'PATCH', { takes_generated: on })
    if (r.ok) load()
  }

  const setCompanyJob = async (seat: Seat, what: 'takes_trip_checks' | 'takes_enquiries' | 'takes_past_clients', on: boolean) => {
    const r = await send(seat.id, `/api/settings/seats/${seat.id}`, 'PATCH', { [what]: on })
    if (r.ok) load()
  }

  const setBackup = async (seat: Seat, memberId: string) => {
    const r = await send(seat.id, `/api/settings/seats/${seat.id}`, 'PATCH', { backup_member_id: memberId || null })
    if (r.ok) load()
  }

  const saveRename = async () => {
    if (!renaming) return
    const r = await send(renaming.id, `/api/settings/seats/${renaming.id}`, 'PATCH', { name: renaming.name, description: renaming.description })
    if (r.ok) { setRenaming(null); load() }
  }

  const remove = async (seat: Seat) => {
    const ok = await dialog.confirm({
      title: t('Remove the seat “{name}”?', { name: seat.name }),
      message: seat.open_tasks
        ? tn(seat.open_tasks, { one: 'Its {count} open task keeps whoever has it now, without a seat.', other: 'Its {count} open tasks keep whoever has them now, without a seat.' })
        : t('Its tasks keep whoever has them now.'),
      confirmText: t('Remove seat'),
    })
    if (!ok) return
    const r = await send(seat.id, `/api/settings/seats/${seat.id}`, 'DELETE')
    if (r.ok) { setNotice({ kind: 'success', text: t('Seat “{name}” removed.', { name: seat.name }) }); load() }
  }

  const byDepartment = useMemo(() => {
    const m = new Map<string, Seat[]>()
    for (const s of seats) m.set(s.department_id, [...(m.get(s.department_id) ?? []), s])
    return m
  }, [seats])
  const shownDepartments = departments.filter(d => d.is_active !== false || byDepartment.has(d.id))
  const activePeople = people.filter(p => p.is_active !== false)

  const holderSelect = (value: HolderValue, onChange: (v: HolderValue) => void, disabled = false, label = t('Held by')) => (
    <select aria-label={label} value={value} disabled={disabled} onChange={e => onChange(e.target.value)} className={inputCls}>
      <option value="">{t('Vacant')}</option>
      {activePeople.length > 0 && (
        <optgroup label={t('People')}>
          {activePeople.map(p => <option key={p.id} value={`p:${p.id}`}>{p.name}</option>)}
        </optgroup>
      )}
      {agents.length > 0 && (
        <optgroup label={t('AI agents')}>
          {agents.map(a => <option key={a.id} value={`a:${a.id}`} disabled={a.status !== 'active' && value !== `a:${a.id}`}>{a.name}{a.status !== 'active' ? t(' (paused)') : ''}</option>)}
        </optgroup>
      )}
    </select>
  )

  if (state === 'loading') return <div className="p-8 flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> {t('Loading seats…')}</div>
  if (state === 'failed') return <div className="p-8 text-red-700">{t('Could not load seats. Only owners and admins can open this page.')}</div>

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2"><Armchair className="w-6 h-6" /> {t('Seats')}</h1>
        <p className="text-sm text-gray-600 mt-1 max-w-3xl">
          {t('A seat is a job in a department, such as “Reservations desk”. One person or one AI agent holds it. The seat that gets a department’s generated tasks gives them to its holder, so nobody has to pick an assignee each time.')}
        </p>
      </div>

      {!enabled && (
        <div className="p-3 rounded-lg bg-amber-50 text-amber-900 text-sm flex gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" /> {t('My Company is not switched on for your company yet. Ask your Autoura administrator.')}
        </div>
      )}

      {notice && (
        <div className={`p-3 rounded-lg text-sm flex gap-2 ${notice.kind === 'success' ? 'bg-green-50 text-green-900' : 'bg-red-50 text-red-800'}`}>
          {notice.kind === 'success' ? <CheckCircle2 className="w-4 h-4 mt-0.5" /> : <AlertCircle className="w-4 h-4 mt-0.5" />}
          <span className="flex-1">{notice.text}</span>
          <button onClick={() => setNotice(null)} aria-label={t('Dismiss')}><X className="w-4 h-4" /></button>
        </div>
      )}

      {enabled && shownDepartments.length === 0 && (
        <div className="p-6 text-center text-sm text-gray-500 border border-dashed border-gray-300 rounded-lg">
          {t('Add a department under Settings › Departments first.')}
        </div>
      )}

      {enabled && (
        <div className="grid gap-4 md:grid-cols-2">
          {shownDepartments.map(d => {
            const list = byDepartment.get(d.id) ?? []
            return (
              <section key={d.id} className={`p-4 border border-gray-200 rounded-lg bg-white space-y-3 ${d.is_active === false ? 'opacity-60' : ''}`}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-medium text-gray-900">{d.name}{d.is_active === false ? t(' (switched off)') : ''}</h2>
                  {(!adding || adding.departmentId !== d.id) && (
                    <button className={smallBtn} onClick={() => setAdding({ departmentId: d.id, name: '', holder: '' })}><Plus className="w-3.5 h-3.5" /> {t('Add seat')}</button>
                  )}
                </div>

                {list.length === 0 && (!adding || adding.departmentId !== d.id) && (
                  <p className="text-sm text-gray-500">{t('No seats yet. Generated tasks for {department} go to whoever is picked each time.', { department: d.name })}</p>
                )}

                {list.map(s => (
                  <div key={s.id} className="p-3 border border-gray-100 rounded-lg bg-gray-50 space-y-2">
                    {renaming?.id === s.id ? (
                      <div className="space-y-2">
                        <input className={inputCls} value={renaming.name} maxLength={80} onChange={e => setRenaming({ ...renaming, name: e.target.value })} aria-label={t('Seat name')} />
                        <input className={inputCls} value={renaming.description} maxLength={300} placeholder={t('What this seat does (optional)')} onChange={e => setRenaming({ ...renaming, description: e.target.value })} aria-label={t('Description')} />
                        <div className="flex justify-end gap-2">
                          <button className={smallBtn} onClick={() => setRenaming(null)}>{t('Cancel')}</button>
                          <button className={smallBtn} disabled={!renaming.name.trim() || busy === s.id} onClick={saveRename}>{t('Save')}</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-medium text-gray-900 flex items-center gap-1.5">
                            {s.holder_agent_id ? <Bot className="w-4 h-4 text-primary-600" /> : <User className="w-4 h-4 text-gray-500" />}
                            {s.name}
                          </div>
                          {s.description && <div className="text-xs text-gray-600">{s.description}</div>}
                          <div className="text-xs text-gray-500 mt-0.5">{tn(s.open_tasks, { one: '{count} open task', other: '{count} open tasks' })}</div>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <button className={smallBtn} aria-label={t('Rename {name}', { name: s.name })} onClick={() => setRenaming({ id: s.id, name: s.name, description: s.description ?? '' })}><Pencil className="w-3.5 h-3.5" /></button>
                          <button className={smallBtn} aria-label={t('Remove {name}', { name: s.name })} disabled={busy === s.id} onClick={() => remove(s)}><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    )}

                    {holderSelect(holderValue(s), v => pickHolder(s, v), busy === s.id || pending?.seat.id === s.id, t('{seat} is held by', { seat: s.name }))}

                    {pending?.seat.id === s.id && (
                      <div className="p-2 rounded border border-amber-200 bg-amber-50 text-sm text-amber-900 space-y-2">
                        <div>
                          {tn(s.open_tasks, {
                            one: 'Give {seat} to {new}. Its {count} open task held by {old} or nobody can move too.',
                            other: 'Give {seat} to {new}. Its {count} open tasks held by {old} or nobody can move too.',
                          }, { seat: s.name, new: holderLabel(pending.holder), old: holderLabel(holderValue(s)) })}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button className={smallBtn} onClick={() => changeHolder(s, pending.holder, true)}>{t('Change and move the tasks')}</button>
                          <button className={smallBtn} onClick={() => changeHolder(s, pending.holder, false)}>{t('Change, leave the tasks')}</button>
                          <button className={smallBtn} onClick={() => setPending(null)}>{t('Cancel')}</button>
                        </div>
                      </div>
                    )}

                    <label className="flex items-center gap-2 text-xs text-gray-700">
                      <input type="checkbox" checked={s.takes_generated} disabled={busy === s.id} onChange={e => setGenerated(s, e.target.checked)} />
                      {t('Gets {department}’s generated tasks', { department: d.name })}
                    </label>
                    <label className="flex items-start gap-2 text-xs text-gray-700">
                      <input type="checkbox" className="mt-0.5" checked={!!s.takes_trip_checks} disabled={busy === s.id} onChange={e => setCompanyJob(s, 'takes_trip_checks', e.target.checked)} />
                      <span>{t('Chases the trip checks: one task for each booked trip with a supplier or traveller to write to. One seat for the whole company.')}</span>
                    </label>
                    <label className="flex items-start gap-2 text-xs text-gray-700">
                      <input type="checkbox" className="mt-0.5" checked={!!s.takes_enquiries} disabled={busy === s.id} onChange={e => setCompanyJob(s, 'takes_enquiries', e.target.checked)} />
                      <span>{t('Follows up enquiries: a task for each customer who waits too long or goes silent before booking. One seat for the whole company.')}</span>
                    </label>
                    <label className="flex items-start gap-2 text-xs text-gray-700">
                      <input type="checkbox" className="mt-0.5" checked={!!s.takes_past_clients} disabled={busy === s.id} onChange={e => setCompanyJob(s, 'takes_past_clients', e.target.checked)} />
                      <span>{t('Writes to past clients: a task for each one due a message about a new trip (Clients → Past clients), at most 5 a day. One seat for the whole company.')}</span>
                    </label>
                    {s.holder_agent_id && (
                      <label className="flex flex-wrap items-center gap-2 text-xs text-gray-700">
                        {t('If the agent hands a task back, tell')}
                        <select aria-label={t('{seat} backup person', { seat: s.name })} value={s.backup_member_id ?? ''} disabled={busy === s.id}
                          onChange={e => setBackup(s, e.target.value)} className={inputCls}>
                          <option value="">{t('Owners and admins')}</option>
                          {people.filter(p => p.is_active !== false).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </label>
                    )}
                  </div>
                ))}

                {adding?.departmentId === d.id && (
                  <div className="p-3 border border-primary-200 rounded-lg space-y-2">
                    <input className={inputCls} autoFocus value={adding.name} maxLength={80} placeholder={t('Seat name, e.g. Reservations desk')} onChange={e => setAdding({ ...adding, name: e.target.value })} aria-label={t('New seat name')} />
                    {holderSelect(adding.holder, v => setAdding({ ...adding, holder: v }), false, t('New seat is held by'))}
                    <div className="flex justify-end gap-2">
                      <button className={smallBtn} onClick={() => setAdding(null)}>{t('Cancel')}</button>
                      <button className="px-3 py-1.5 text-xs bg-primary-600 text-white rounded-lg hover:bg-primary-700 inline-flex items-center gap-1 disabled:opacity-40"
                        disabled={!adding.name.trim() || busy === 'create'} onClick={create}>
                        {busy === 'create' && <Loader2 className="w-3.5 h-3.5 animate-spin" />} {t('Add seat')}
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
