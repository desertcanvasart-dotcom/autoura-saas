'use client'

// ============================================
// Sales board: every enquiry, from first message to finished trip
// ============================================
// docs/plans/SALES-BOARD.md. Cards move by themselves (lib/sales/stage.ts):
// there is no dragging. Staff close, assign or block from a card's menu, or
// for several chosen cards at once; opening one shows the request.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Clock, Globe, Mail, MessageCircle, ConciergeBell, MoreHorizontal, Plus, RefreshCw, Search, Settings2, Undo2, User, UserCircle, Users, X } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import LoadError from '@/components/LoadError'
import { useRole } from '@/hooks/useRole'
import { useVocabulary } from '@/hooks/useVocabulary'
import { msg } from '@/lib/i18n/core'
import { waitOf } from '@/lib/reports/reply-times'
import { closedReason, COLUMNS, STAGE_LABEL, type Column } from '@/lib/sales/stage'
import { filterCards, orderCards, SALES_SOURCES, SOURCE_LABEL, totalOf, type SalesCard } from '@/lib/sales/board'
import { formatNumber } from '@/lib/i18n/format'
import type { WorkingHours } from '@/lib/sales/working-hours'
import CardMenu from './CardMenu'
import CasePanel from './CasePanel'
import QuietList from './QuietList'
import NewRequestDialog from './NewRequestDialog'
import RequestActions, { changeRequests, type Done, type Member } from './RequestActions'
import WorkingHoursDialog from './WorkingHoursDialog'

interface Board { cards: SalesCard[]; seesTotals: boolean; currency: string; workingHours: WorkingHours; timeZone: string }
type View = 'open' | 'quiet' | 'closed'
type ClosedList = 'lost' | 'not_enquiry' | 'cancelled'

const SOURCE_ICON: Record<string, typeof Mail> = { website: Globe, whatsapp: MessageCircle, email: Mail, concierge: ConciergeBell, direct: User }
const PERIODS = [{ key: 'all', label: msg('Asked any time') }, { key: '30', label: msg('Asked in the last 30 days') }, { key: '90', label: msg('Asked in the last 90 days') }, { key: '365', label: msg('Asked in the last year') }]
const VIEWS: Array<{ key: View; label: string }> = [{ key: 'open', label: msg('Board') }, { key: 'quiet', label: msg('Gone quiet') }, { key: 'closed', label: msg('Closed') }]
const CLOSED: ClosedList[] = ['lost', 'not_enquiry', 'cancelled']
const REFRESH_MS = 60_000

const LATE = {
  ok: 'border-gray-200',
  amber: 'border-gray-200 border-l-4 border-l-amber-400',
  red: 'border-gray-200 border-l-4 border-l-red-500',
}
const LATE_TEXT = { ok: 'text-gray-500', amber: 'text-amber-700 font-medium', red: 'text-red-700 font-medium' }
const MARK = {
  accepted: { label: msg('Accepted the quote'), cls: 'bg-green-100 text-green-800' },
  declined: { label: msg('Said “Not for me”'), cls: 'bg-red-100 text-red-800' },
  opened: { label: msg('Opened the quote'), cls: 'bg-blue-100 text-blue-800' },
}

/** The customer's answer on the trip plan page (no price yet). */
const PLAN_MARK = {
  agreed: { label: msg('Agreed to the plan'), cls: 'bg-green-100 text-green-800' },
  changes: { label: msg('Wants changes to the plan'), cls: 'bg-amber-100 text-amber-800' },
}

// globals.css makes every select full width.
const select = 'px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-700 bg-white max-w-full'
const filter = `${select} !w-[calc(50%-0.25rem)] md:!w-auto`

async function fetchBoard(scope: string, days: string): Promise<Board> {
  const res = await fetch(`/api/sales-board?scope=${scope}&days=${days}`)
  const json = await res.json().catch(() => ({}))
  if (!json.success) throw Object.assign(new Error(json.error || 'failed'), { status: res.status })
  return json.data
}

/** Its tick box and menu; null for a card that is finished or closed. */
interface Handles { chosen: boolean; onChoose: (on: boolean) => void; menuOpen: boolean; onMenu: (button: HTMLElement) => void }

function Card({ card, owner, reason, onOpen, handles }: { card: SalesCard; owner: string | null; reason: string | null; onOpen: () => void; handles: Handles | null }) {
  const { t, tn, language, money } = useI18n()
  const Icon = SOURCE_ICON[card.source] ?? User
  const wait = card.waitingSince ? waitOf((Date.now() - new Date(card.waitingSince).getTime()) / 60000) : null
  const waited = wait && (wait.unit === 'days' ? tn(wait.n, { one: '{count} day', other: '{count} days' }, { count: formatNumber(wait.n, language) }) : `${formatNumber(wait.n, language)} ${wait.unit}`)
  return (
    // The tick box and the menu sit over the card: a button cannot hold them.
    <div className="relative">
    {handles && (
      <>
        <label className="absolute left-0 top-0 z-[1] p-3 cursor-pointer">
          <input type="checkbox" aria-label={t('Choose {name}', { name: card.name })} checked={handles.chosen} onChange={e => handles.onChoose(e.target.checked)} className="block !w-4 h-4 ml-1 mt-0.5" />
        </label>
        <button type="button" aria-label={t('Actions for {name}', { name: card.name })} title={t('Close, assign or block')} aria-haspopup="dialog" aria-expanded={handles.menuOpen} onClick={e => handles.onMenu(e.currentTarget)}
          className="absolute right-1.5 top-1.5 z-[1] p-1.5 rounded text-gray-500 hover:bg-gray-100 hover:text-gray-900"><MoreHorizontal className="w-4 h-4" aria-hidden /></button>
      </>
    )}
    <button type="button" onClick={onOpen} className={`w-full text-left bg-white border rounded-lg p-3 shadow-sm hover:shadow transition-shadow ${LATE[card.late]} ${handles?.chosen ? 'ring-2 ring-inset ring-primary-500' : ''}`}>
      <span className={`flex items-start justify-between gap-2 ${handles ? 'pl-7 pr-7' : ''}`}>
        <span className="font-medium text-sm text-gray-900 break-words min-w-0">{card.name}</span>
        <Icon className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" role="img" aria-label={t(SOURCE_LABEL[card.source] ?? card.source)} />
      </span>
      {card.trip && <span className="block text-xs text-gray-600 mt-0.5 line-clamp-2">{card.trip}</span>}
      {(card.dates || card.travellers) && (
        <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-500 mt-1.5">
          {card.dates && <span className="inline-flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" aria-hidden />{card.dates}</span>}
          {card.travellers && <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" aria-label={t('Travellers')} />{card.travellers}</span>}
        </span>
      )}
      {card.value && <span className="block text-sm font-semibold text-gray-900 tabular-nums mt-1.5">{money(card.value.amount, card.value.currency)}</span>}
      {card.quoteMark && <span className={`inline-block mt-1.5 px-1.5 py-0.5 rounded text-xs ${MARK[card.quoteMark].cls}`}>{t(MARK[card.quoteMark].label)}</span>}
      {card.planMark && <span className={`inline-block mt-1.5 px-1.5 py-0.5 rounded text-xs ${PLAN_MARK[card.planMark].cls}`}>{t(PLAN_MARK[card.planMark].label)}</span>}
      {card.depositMissing && <span className="inline-block mt-1.5 px-1.5 py-0.5 rounded text-xs bg-amber-100 text-amber-800">{t('No deposit recorded')}</span>}
      {reason && <span className="block text-xs text-gray-700 mt-1.5">{reason}</span>}
      {(waited || owner) && (
        <span className="flex items-center justify-between gap-2 text-xs mt-2">
          {waited ? <span className={`inline-flex items-center gap-1 ${LATE_TEXT[card.late]}`}><Clock className="w-3.5 h-3.5" aria-hidden />{t('Waiting {time}', { time: waited })}</span> : <span />}
          {owner && <span className="inline-flex items-center gap-1 text-gray-500 min-w-0"><UserCircle className="w-3.5 h-3.5 shrink-0" aria-hidden /><span className="truncate">{owner}</span></span>}
        </span>
      )}
    </button>
    </div>
  )
}

export default function SalesBoardPage() {
  const { t, tn, date, money } = useI18n()
  const { isAdmin, isManager } = useRole()
  const monthLabel = (m: string) => date(`${m}-01`, { month: 'long', year: 'numeric' })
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
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set())
  const [menu, setMenu] = useState<{ card: SalesCard; anchor: HTMLElement } | null>(null)
  const [done, setDone] = useState<Done | null>(null)
  const [undoing, setUndoing] = useState(false)
  const [column, setColumn] = useState<Column>('new')
  const [openId, setOpenId] = useState<string | null>(null)
  // The inbox links to a request (?request=): its card opens at once.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('request')
    if (id) setOpenId(id)
  }, [])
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
  const shown = useMemo(() => orderCards(filterCards(all, { source, assignee, month, search })), [all, source, assignee, month, search])
  const quiet = shown.filter(c => c.quietSince)
  const inStage = (s: SalesCard['stage']) => shown.filter(c => c.stage === s)

  // Only what is on screen: a filter never changes something nobody can see.
  const offered = view === 'closed' ? [] : view === 'quiet' ? quiet : shown.filter(c => c.stage !== 'completed')
  const picked = offered.filter(c => chosen.has(c.id))

  const choose = (cards: SalesCard[], on: boolean) => setChosen(old => {
    const next = new Set(old)
    for (const c of cards) { if (on) next.add(c.id); else next.delete(c.id) }
    return next
  })
  const show = (v: View) => { setView(v); setChosen(new Set()); setMenu(null) }
  const closeMenu = useCallback(() => setMenu(null), [])
  const finished = async (d: Done | null) => {
    setMenu(null)
    if (d) { setDone(d); setChosen(new Set()) }
    await load(true)
  }
  const undo = async () => {
    if (!done?.undo) return
    setUndoing(true)
    const r = await changeRequests({ ids: done.undo.ids, action: 'undo', unblock: done.undo.unblock }, t)
    setDone(r ? { text: tn(r.changed.length, { one: 'Undone: the card is back.', other: 'Undone: {count} cards are back.' }), undo: null } : null)
    await load(true)
    setUndoing(false)
  }

  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => setDone(null), done.undo ? 60_000 : 8_000)
    return () => clearTimeout(timer)
  }, [done])

  if (error?.status === 403) {
    return <div className="p-8 text-center text-sm text-gray-600">{t(error.message)}</div>
  }

  const cardOf = (c: SalesCard) => (
    <Card card={c} owner={c.assignedTo ? nameOf.get(c.assignedTo) ?? null : null} onOpen={() => setOpenId(c.id)}
      handles={view === 'closed' || c.stage === 'completed' ? null : {
        chosen: chosen.has(c.id), onChoose: on => choose([c], on),
        menuOpen: menu?.card.id === c.id, onMenu: anchor => setMenu(m => (m?.card.id === c.id ? null : { card: c, anchor })),
      }}
      reason={view === 'quiet' && c.quietSince ? t('Quiet since {date}', { date: date(c.quietSince, { day: 'numeric', month: 'short' }) })
        : [closedReason(c.stage, c.lostReason, reasonLabel, t), c.lostNote].filter(Boolean).join(': ') || null} />
  )
  const chooseAll = (cards: SalesCard[]) => {
    const every = cards.every(c => chosen.has(c.id))
    return <button type="button" onClick={() => choose(cards, !every)} className="text-xs text-primary-700 hover:underline">{every ? t('Clear') : t('Choose all')}</button>
  }
  const renderCard = (c: SalesCard) => <li key={c.id}>{cardOf(c)}</li>

  return (
    <>
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">{t('Sales board')}</h1>
          <p className="text-sm text-gray-500">{t('Every trip request. Cards move by themselves as you reply, quote and take the deposit.')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => load(true)} aria-label={t('Refresh')} title={t('Refresh')} className="p-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50"><RefreshCw className="w-4 h-4" /></button>
          {isAdmin && board && (
            <button type="button" onClick={() => setDialog('hours')} className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50">
              <Settings2 className="w-4 h-4" aria-hidden /> {t('Working hours')}
            </button>
          )}
          <button type="button" onClick={() => setDialog('request')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700">
            <Plus className="w-4 h-4" aria-hidden /> {t('New request')}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t('Which requests')} className="inline-flex rounded-lg border border-gray-300 overflow-hidden">
          {VIEWS.map(v => (
            <button key={v.key} type="button" aria-pressed={view === v.key} onClick={() => show(v.key)}
              className={`px-3 py-1.5 text-sm ${view === v.key ? 'bg-primary-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}>
              {t(v.label)}{v.key === 'quiet' && scope === 'open' && quiet.length > 0 && <span className="tabular-nums"> {quiet.length}</span>}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-60">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" aria-hidden />
          <input type="search" aria-label={t('Search the board')} placeholder={t('Name, phone, email or trip')} value={search} onChange={e => setSearch(e.target.value)}
            className="w-full !pl-8 pr-2.5 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white" />
        </div>
        <select aria-label={t('Source')} className={filter} value={source} onChange={e => setSource(e.target.value)}>
          <option value="all">{t('All sources')}</option>
          {SALES_SOURCES.map(s => <option key={s} value={s}>{t(SOURCE_LABEL[s])}</option>)}
        </select>
        <select aria-label={t('Person responsible')} className={filter} value={assignee} onChange={e => setAssignee(e.target.value)}>
          <option value="all">{t('Anyone responsible')}</option>
          <option value="none">{t('Nobody yet')}</option>
          {members.filter(m => m.is_active !== false || m.id === assignee).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select aria-label={t('Travel month')} className={filter} value={month} onChange={e => setMonth(e.target.value)}>
          <option value="all">{t('Any travel month')}</option>
          {months.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
        <select aria-label={t('Asked')} className={filter} value={days} onChange={e => setDays(e.target.value)}>
          {PERIODS.map(p => <option key={p.key} value={p.key}>{t(p.label)}</option>)}
        </select>
      </div>

      {board && !error && search.trim() && (
        <p className="text-sm text-gray-600" role="status">
          {(n => (n ? tn(n, { one: '{count} request found.', other: '{count} requests found.' }) : t('No requests found.')))(view === 'quiet' ? quiet.length : shown.length)}{' '}
          {view !== 'open' && <button type="button" onClick={() => show('open')} className="text-primary-700 hover:underline">{t('Look on the board')}</button>}
          {view !== 'closed' && <button type="button" onClick={() => show('closed')} className="text-primary-700 hover:underline">{t('Look in Closed')}</button>}
        </p>
      )}

      {error ? <LoadError what={t('the sales board')} onRetry={() => load()} /> : !board ? (
        <p className="py-16 text-center text-sm text-gray-500" role="status">{t('Loading…')}</p>
      ) : view === 'quiet' ? (
        <QuietList cards={quiet} renderCard={renderCard} chooseAll={chooseAll} />
      ) : view === 'closed' ? (
        <>
          <div className="flex flex-wrap gap-2">
            {CLOSED.map(k => (
              <button key={k} type="button" aria-pressed={closedList === k} onClick={() => setClosedList(k)}
                className={`px-3 py-1.5 rounded-full text-sm border ${closedList === k ? 'bg-primary-50 border-primary-600 text-primary-700' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}>
                {t(STAGE_LABEL[k])} <span className="tabular-nums">{inStage(k).length}</span>
              </button>
            ))}
          </div>
          {inStage(closedList).length === 0
            ? <p className="py-12 text-center text-sm text-gray-500">{t('Nothing here.')}</p>
            : <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{inStage(closedList).map(renderCard)}</ul>}
        </>
      ) : (
        <>
          {/* A phone shows one column at a time. */}
          <select aria-label={t('Column')} className={`${select} w-full md:hidden`} value={column} onChange={e => { setColumn(e.target.value as Column); setChosen(new Set()) }}>
            {COLUMNS.map(s => <option key={s} value={s}>{t(STAGE_LABEL[s])}{s === 'completed' && !completed ? '' : ` (${inStage(s).length})`}</option>)}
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
                      {t(STAGE_LABEL[s])}
                      {!unloaded && <span className="text-xs font-medium text-gray-600 bg-white rounded-full px-2 py-0.5 tabular-nums">{cards.length}</span>}
                    </h2>
                    {((board.seesTotals && total > 0) || (cards.length > 1 && s !== 'completed')) && (
                      <div className="flex items-baseline justify-between gap-2 mt-0.5">
                        <span className="text-xs text-gray-600 tabular-nums">{board.seesTotals && total > 0 && money(total, board.currency)}</span>
                        {cards.length > 1 && s !== 'completed' && chooseAll(cards)}
                      </div>
                    )}
                    {board.seesTotals && unconverted.length > 0 && (
                      <p className="text-xs text-amber-700 mt-0.5">
                        {t('Not in the total (no exchange rate): {list}', { list: unconverted.map(c => `${c.name} ${money(c.value!.amount, c.value!.currency)}`).join(', ') })}
                      </p>
                    )}
                  </header>
                  {unloaded ? (
                    <button type="button" onClick={showCompleted} disabled={completedBusy} className="w-full py-2 text-sm text-primary-700 hover:underline disabled:text-gray-500">
                      {completedBusy ? t('Loading…') : t('Show completed trips')}
                    </button>
                  ) : cards.length === 0 ? (
                    <p className="py-6 text-center text-xs text-gray-500">{t('None')}</p>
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
      {(picked.length > 0 || done) && (
        <div className="sticky bottom-0 z-[60] px-4 pb-4 sm:px-6 space-y-2 pointer-events-none">
          {done && (
            <div className="pointer-events-auto mx-auto max-w-2xl flex items-center gap-3 px-4 py-2.5 bg-gray-900 text-white rounded-lg shadow-lg">
              <p className="flex-1 min-w-0 text-sm" role="status">{done.text}</p>
              {done.undo && <button type="button" disabled={undoing} onClick={undo} className="inline-flex items-center gap-1.5 text-sm font-semibold underline disabled:opacity-60"><Undo2 className="w-4 h-4" aria-hidden /> {t('Undo')}</button>}
              <button type="button" aria-label={t('Dismiss')} onClick={() => setDone(null)} className="p-1 rounded hover:bg-white/10"><X className="w-4 h-4" aria-hidden /></button>
            </div>
          )}
          {picked.length > 0 && (
            <section aria-label={t('Chosen requests')} className="pointer-events-auto mx-auto max-w-2xl p-3 bg-white border border-gray-300 rounded-lg shadow-lg">
              <div className="flex items-center justify-between gap-3 mb-2">
                <p className="text-sm font-medium text-gray-900" role="status">{tn(picked.length, { one: '{count} chosen', other: '{count} chosen' })}</p>
                <button type="button" onClick={() => setChosen(new Set())} className="text-sm text-primary-700 hover:underline">{t('Clear')}</button>
              </div>
              <RequestActions cards={picked} members={members} canBlock={isAdmin || isManager} quiet={view === 'quiet'} onDone={finished} />
            </section>
          )}
        </div>
      )}
      {menu && (
        <CardMenu key={menu.card.id} anchor={menu.anchor} name={menu.card.name} onClose={closeMenu}>
          <RequestActions menu cards={[menu.card]} members={members} canBlock={isAdmin || isManager} quiet={view === 'quiet'} onDone={finished} />
        </CardMenu>
      )}
      {openId && <CasePanel key={openId} id={openId} currency={board?.currency ?? 'EUR'} onClose={() => setOpenId(null)} onChanged={() => load(true)} />}
      {dialog === 'request' && <NewRequestDialog onClose={() => setDialog(null)} onAdded={id => { setDialog(null); setView('open'); load(true); setOpenId(id) }} />}
      {dialog === 'hours' && board && (
        <WorkingHoursDialog hours={board.workingHours} timeZone={board.timeZone} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); load(true) }} />
      )}
    </>
  )
}
