'use client'

// ============================================
// Sales board: every enquiry, from first message to finished trip
// ============================================
// docs/plans/SALES-BOARD.md. Cards move by themselves (lib/sales/stage.ts):
// there is no dragging. Opening one shows the request and the three things
// staff can do to it.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Clock, Globe, Mail, MessageCircle, ConciergeBell, Plus, RefreshCw, Settings2, User, UserCircle, Users } from 'lucide-react'
import LoadError from '@/components/LoadError'
import { useRole } from '@/hooks/useRole'
import { useVocabulary } from '@/hooks/useVocabulary'
import { formatMoney } from '@/lib/currency-totals'
import { formatWait } from '@/lib/reports/reply-times'
import { COLUMNS, STAGE_LABEL, type Column } from '@/lib/sales/stage'
import { filterCards, orderCards, SALES_SOURCES, SOURCE_LABEL, totalOf, type SalesCard } from '@/lib/sales/board'
import type { WorkingHours } from '@/lib/sales/working-hours'
import CasePanel from './CasePanel'
import QuietList from './QuietList'
import NewRequestDialog from './NewRequestDialog'
import WorkingHoursDialog from './WorkingHoursDialog'

interface Board { cards: SalesCard[]; seesTotals: boolean; currency: string; workingHours: WorkingHours; timeZone: string }
interface Member { id: string; name: string; is_active: boolean | null }
type View = 'open' | 'quiet' | 'closed'
type ClosedList = 'lost' | 'not_enquiry' | 'cancelled'

const SOURCE_ICON: Record<string, typeof Mail> = { website: Globe, whatsapp: MessageCircle, email: Mail, concierge: ConciergeBell, direct: User }
const PERIODS = [{ key: 'all', label: 'Any time' }, { key: '30', label: 'Last 30 days' }, { key: '90', label: 'Last 90 days' }, { key: '365', label: 'Last year' }]
const VIEWS: Array<{ key: View; label: string }> = [{ key: 'open', label: 'Board' }, { key: 'quiet', label: 'Gone quiet' }, { key: 'closed', label: 'Closed' }]
const CLOSED: ClosedList[] = ['lost', 'not_enquiry', 'cancelled']
const REFRESH_MS = 60_000

const LATE = {
  ok: 'border-gray-200',
  amber: 'border-gray-200 border-l-4 border-l-amber-400',
  red: 'border-gray-200 border-l-4 border-l-red-500',
}
const LATE_TEXT = { ok: 'text-gray-500', amber: 'text-amber-700 font-medium', red: 'text-red-700 font-medium' }
const MARK = {
  accepted: { label: 'Accepted the quote', cls: 'bg-green-100 text-green-800' },
  declined: { label: 'Said “Not for me”', cls: 'bg-red-100 text-red-800' },
  opened: { label: 'Opened the quote', cls: 'bg-blue-100 text-blue-800' },
}

const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
// globals.css makes every select full width.
const select = 'px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-700 bg-white max-w-full'
const filter = `${select} !w-[calc(50%-0.25rem)] md:!w-auto`

async function fetchBoard(scope: string, days: string): Promise<Board> {
  const res = await fetch(`/api/sales-board?scope=${scope}&days=${days}`)
  const json = await res.json().catch(() => ({}))
  if (!json.success) throw Object.assign(new Error(json.error || 'failed'), { status: res.status })
  return json.data
}

function Card({ card, owner, reason, onOpen }: { card: SalesCard; owner: string | null; reason: string | null; onOpen: () => void }) {
  const Icon = SOURCE_ICON[card.source] ?? User
  const waited = card.waitingSince ? formatWait((Date.now() - new Date(card.waitingSince).getTime()) / 60000) : null
  return (
    <button type="button" onClick={onOpen} className={`w-full text-left bg-white border rounded-lg p-3 shadow-sm hover:shadow transition-shadow ${LATE[card.late]}`}>
      <span className="flex items-start justify-between gap-2">
        <span className="font-medium text-sm text-gray-900 break-words min-w-0">{card.name}</span>
        <Icon className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" role="img" aria-label={SOURCE_LABEL[card.source] ?? card.source} />
      </span>
      {card.trip && <span className="block text-xs text-gray-600 mt-0.5 line-clamp-2">{card.trip}</span>}
      {(card.dates || card.travellers) && (
        <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-500 mt-1.5">
          {card.dates && <span className="inline-flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" aria-hidden />{card.dates}</span>}
          {card.travellers && <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" aria-label="Travellers" />{card.travellers}</span>}
        </span>
      )}
      {card.value && <span className="block text-sm font-semibold text-gray-900 tabular-nums mt-1.5">{formatMoney(card.value.amount, card.value.currency)}</span>}
      {card.quoteMark && <span className={`inline-block mt-1.5 px-1.5 py-0.5 rounded text-xs ${MARK[card.quoteMark].cls}`}>{MARK[card.quoteMark].label}</span>}
      {card.depositMissing && <span className="inline-block mt-1.5 px-1.5 py-0.5 rounded text-xs bg-amber-100 text-amber-800">No deposit recorded</span>}
      {reason && <span className="block text-xs text-gray-700 mt-1.5">{reason}</span>}
      {(waited || owner) && (
        <span className="flex items-center justify-between gap-2 text-xs mt-2">
          {waited ? <span className={`inline-flex items-center gap-1 ${LATE_TEXT[card.late]}`}><Clock className="w-3.5 h-3.5" aria-hidden />Waiting {waited}</span> : <span />}
          {owner && <span className="inline-flex items-center gap-1 text-gray-500 min-w-0"><UserCircle className="w-3.5 h-3.5 shrink-0" aria-hidden /><span className="truncate">{owner}</span></span>}
        </span>
      )}
    </button>
  )
}

export default function SalesBoardPage() {
  const { isAdmin } = useRole()
  const { labelFor: reasonLabel } = useVocabulary('lost_reason')
  const [view, setView] = useState<View>('open')
  // Gone quiet is part of the open cards: nothing more to load.
  const scope = view === 'closed' ? 'closed' : 'open'
  const [closedList, setClosedList] = useState<ClosedList>('lost')
  const [days, setDays] = useState('all')
  const [board, setBoard] = useState<Board | null>(null)
  const [completed, setCompleted] = useState<SalesCard[] | null>(null)
  const [completedBusy, setCompletedBusy] = useState(false)
  const [error, setError] = useState<{ status?: number; message: string } | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [source, setSource] = useState('all')
  const [assignee, setAssignee] = useState('all')
  const [month, setMonth] = useState('all')
  const [column, setColumn] = useState<Column>('new')
  const [openId, setOpenId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<'request' | 'hours' | null>(null)
  const wantsCompleted = useRef(false)
  const turn = useRef(0)

  // The answer to an older question (view or period changed since) is dropped.
  const load = useCallback(async (quiet = false) => {
    const mine = ++turn.current
    if (!quiet) { setError(null); setBoard(null); setCompleted(null) }
    try {
      const [main, done] = await Promise.all([
        fetchBoard(scope, days),
        scope === 'open' && wantsCompleted.current ? fetchBoard('completed', days) : null,
      ])
      if (mine !== turn.current) return
      setBoard(main)
      setCompleted(done?.cards ?? null)
      setError(null)
    } catch (e) {
      // A refresh that failed keeps what is on screen.
      if (mine === turn.current && !quiet) setError({ status: (e as { status?: number }).status, message: (e as Error).message })
    }
  }, [scope, days])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') load(true) }
    const timer = setInterval(refresh, REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [load])

  useEffect(() => {
    fetch('/api/team-members').then(r => r.json()).then(j => { if (j.success) setMembers(j.data ?? []) }).catch(() => undefined)
  }, [])

  const showCompleted = async () => {
    wantsCompleted.current = true
    setCompletedBusy(true)
    await load(true)
    setCompletedBusy(false)
  }

  const nameOf = useMemo(() => new Map(members.map(m => [m.id, m.name])), [members])
  const all = useMemo(() => [...(board?.cards ?? []), ...(completed ?? [])], [board, completed])
  const months = useMemo(() => [...new Set([...all.flatMap(c => (c.month ? [c.month] : [])), ...(month === 'all' ? [] : [month])])].sort(), [all, month])
  const shown = useMemo(() => orderCards(filterCards(all, { source, assignee, month })), [all, source, assignee, month])
  const quiet = shown.filter(c => c.quietSince)
  const inStage = (s: SalesCard['stage']) => shown.filter(c => c.stage === s)

  if (error?.status === 403) {
    return <div className="p-8 text-center text-sm text-gray-600">{error.message}</div>
  }

  const cardOf = (c: SalesCard) => (
    <Card card={c} owner={c.assignedTo ? nameOf.get(c.assignedTo) ?? null : null} onOpen={() => setOpenId(c.id)}
      reason={view === 'quiet' && c.quietSince ? `Quiet since ${new Date(c.quietSince).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
        : c.lostReason ? `${reasonLabel(c.lostReason)}${c.lostNote ? `: ${c.lostNote}` : ''}` : c.lostNote} />
  )
  const renderCard = (c: SalesCard) => <li key={c.id}>{cardOf(c)}</li>

  return (
    <>
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Sales board</h1>
          <p className="text-sm text-gray-500">Every trip request. Cards move by themselves as you reply, quote and take the deposit.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => load(true)} aria-label="Refresh" title="Refresh" className="p-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50"><RefreshCw className="w-4 h-4" /></button>
          {isAdmin && board && (
            <button type="button" onClick={() => setDialog('hours')} className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50">
              <Settings2 className="w-4 h-4" aria-hidden /> Working hours
            </button>
          )}
          <button type="button" onClick={() => setDialog('request')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700">
            <Plus className="w-4 h-4" aria-hidden /> New request
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Which requests" className="inline-flex rounded-lg border border-gray-300 overflow-hidden">
          {VIEWS.map(v => (
            <button key={v.key} type="button" aria-pressed={view === v.key} onClick={() => setView(v.key)}
              className={`px-3 py-1.5 text-sm ${view === v.key ? 'bg-primary-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}>
              {v.label}{v.key === 'quiet' && scope === 'open' && quiet.length > 0 && <span className="tabular-nums"> {quiet.length}</span>}
            </button>
          ))}
        </div>
        <select aria-label="Source" className={filter} value={source} onChange={e => setSource(e.target.value)}>
          <option value="all">All sources</option>
          {SALES_SOURCES.map(s => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}
        </select>
        <select aria-label="Person responsible" className={filter} value={assignee} onChange={e => setAssignee(e.target.value)}>
          <option value="all">Anyone responsible</option>
          <option value="none">Nobody yet</option>
          {members.filter(m => m.is_active !== false || m.id === assignee).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select aria-label="Travel month" className={filter} value={month} onChange={e => setMonth(e.target.value)}>
          <option value="all">Any travel month</option>
          {months.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
        <select aria-label="Asked" className={filter} value={days} onChange={e => setDays(e.target.value)}>
          {PERIODS.map(p => <option key={p.key} value={p.key}>{p.key === 'all' ? 'Asked any time' : `Asked in the ${p.label.toLowerCase()}`}</option>)}
        </select>
      </div>

      {error ? <LoadError what="the sales board" onRetry={() => load()} /> : !board ? (
        <p className="py-16 text-center text-sm text-gray-500" role="status">Loading…</p>
      ) : view === 'quiet' ? (
        <QuietList cards={quiet} renderCard={cardOf} onClosed={() => load(true)} />
      ) : view === 'closed' ? (
        <>
          <div className="flex flex-wrap gap-2">
            {CLOSED.map(k => (
              <button key={k} type="button" aria-pressed={closedList === k} onClick={() => setClosedList(k)}
                className={`px-3 py-1.5 rounded-full text-sm border ${closedList === k ? 'bg-primary-50 border-primary-600 text-primary-700' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}>
                {STAGE_LABEL[k]} <span className="tabular-nums">{inStage(k).length}</span>
              </button>
            ))}
          </div>
          {inStage(closedList).length === 0
            ? <p className="py-12 text-center text-sm text-gray-500">Nothing here.</p>
            : <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{inStage(closedList).map(renderCard)}</ul>}
        </>
      ) : (
        <>
          {/* A phone shows one column at a time. */}
          <select aria-label="Column" className={`${select} w-full md:hidden`} value={column} onChange={e => setColumn(e.target.value as Column)}>
            {COLUMNS.map(s => <option key={s} value={s}>{STAGE_LABEL[s]}{s === 'completed' && !completed ? '' : ` (${inStage(s).length})`}</option>)}
          </select>
          <div className="md:flex md:gap-3 md:overflow-x-auto md:pb-3">
            {COLUMNS.map(s => {
              const cards = inStage(s)
              const { total, unconverted } = totalOf(cards)
              const unloaded = s === 'completed' && !completed
              return (
                <section key={s} aria-labelledby={`col-${s}`} className={`${column === s ? 'block' : 'hidden'} md:block md:w-64 md:shrink-0 bg-gray-100 rounded-lg p-2`}>
                  <header className="px-1 pb-2">
                    <h2 id={`col-${s}`} className="text-sm font-semibold text-gray-800 flex items-center justify-between">
                      {STAGE_LABEL[s]}
                      {!unloaded && <span className="text-xs font-medium text-gray-600 bg-white rounded-full px-2 py-0.5 tabular-nums">{cards.length}</span>}
                    </h2>
                    {board.seesTotals && total > 0 && <p className="text-xs text-gray-600 tabular-nums mt-0.5">{formatMoney(total, board.currency)}</p>}
                    {board.seesTotals && unconverted.length > 0 && (
                      <p className="text-xs text-amber-700 mt-0.5">
                        Not in the total (no exchange rate): {unconverted.map(c => `${c.name} ${formatMoney(c.value!.amount, c.value!.currency)}`).join(', ')}
                      </p>
                    )}
                  </header>
                  {unloaded ? (
                    <button type="button" onClick={showCompleted} disabled={completedBusy} className="w-full py-2 text-sm text-primary-700 hover:underline disabled:text-gray-500">
                      {completedBusy ? 'Loading…' : 'Show completed trips'}
                    </button>
                  ) : cards.length === 0 ? (
                    <p className="py-6 text-center text-xs text-gray-500">None</p>
                  ) : (
                    <ul className="space-y-2 md:max-h-[calc(100vh-19rem)] md:overflow-y-auto">{cards.map(renderCard)}</ul>
                  )}
                </section>
              )
            })}
          </div>
        </>
      )}
    </div>

      {/* Outside the spaced list: its top margin pushed these overlays down 16px. */}
      {openId && <CasePanel key={openId} id={openId} currency={board?.currency ?? 'EUR'} onClose={() => setOpenId(null)} onChanged={() => load(true)} />}
      {dialog === 'request' && <NewRequestDialog onClose={() => setDialog(null)} onAdded={id => { setDialog(null); setView('open'); load(true); setOpenId(id) }} />}
      {dialog === 'hours' && board && (
        <WorkingHoursDialog hours={board.workingHours} timeZone={board.timeZone} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); load(true) }} />
      )}
    </>
  )
}
