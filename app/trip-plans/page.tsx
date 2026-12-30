'use client'

// ============================================
// Trip plans: the programme first, the price later
// ============================================
// docs/plans/TRIP-PLAN-FIRST.md. Two lists: the customers' plans (no price
// yet) and the saved plans kept for reuse. "New plan" asks how to start: from
// a conversation (pasted or uploaded, read by the AI) or empty; a saved plan's "Start a plan" copies it.

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Archive, BookmarkCheck, CalendarDays, LayoutGrid, List, Loader2, Map, Plus, Search, Table2, Trash2, Users } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import NewPlanDialog from '@/components/trip-plans/NewPlanDialog'
import LoadError from '@/components/LoadError'
import { useRole } from '@/hooks/useRole'
import { useVocabulary } from '@/hooks/useVocabulary'
import { showToast } from '@/app/contexts/ToastContext'
import { cleanDays, planCities, planMatches, planPax, shortDate, type PlanRow } from '@/lib/trip-plans/core'
import { PLAN_PAGE_SIZE_KEY, PLAN_VIEW_KEY, readPlanPageSize, readPlanView, type PlanView } from '@/lib/trip-plans/list-view'
import { pageOf } from '@/lib/clients/list-paging'
import { PageBar } from '@/components/clients/ClientListViews'
import { useConfirmDialog } from '@/components/ConfirmDialog'

type Tab = 'plan' | 'saved'
const STATUS: Record<string, { label: string; cls: string }> = {
  draft: { label: msg('Not sent'), cls: 'bg-gray-50 text-gray-700 border-gray-200' },
  sent: { label: msg('Sent'), cls: 'bg-blue-50 text-blue-800 border-blue-200' },
  changes: { label: msg('Changes asked'), cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  agreed: { label: msg('Agreed'), cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  priced: { label: msg('Priced'), cls: 'bg-green-50 text-green-800 border-green-200' },
  archived: { label: msg('Archived'), cls: 'bg-gray-100 text-gray-600 border-gray-200' },
}

export default function TripPlansPage() {
  const router = useRouter()
  const { t, tn, language, date } = useI18n()
  const day = (iso: string) => (language === 'en' ? shortDate(iso) : date(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))
  const nameOf = (r: PlanRow) => r.name || t('Untitled plan')
  const daysText = (n: number) => tn(n, { one: '{count} day', other: '{count} days' })
  const { isViewer } = useRole()
  const tier = useVocabulary('tier')
  const [tab, setTab] = useState<Tab>('plan')
  const [archived, setArchived] = useState(false)
  const [rows, setRows] = useState<PlanRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [reload, setReload] = useState(0)
  const [view, setView] = useState<PlanView>('cards')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const dialog = useConfirmDialog()
  useEffect(() => {
    try {
      setView(readPlanView(localStorage.getItem(PLAN_VIEW_KEY)))
      setPageSize(readPlanPageSize(localStorage.getItem(PLAN_PAGE_SIZE_KEY)))
    } catch { /* private mode */ }
  }, [])
  const choosePageSize = (n: number) => { setPageSize(n); setPage(1); try { localStorage.setItem(PLAN_PAGE_SIZE_KEY, String(n)) } catch { /* private mode */ } }
  const chooseView = (v: PlanView) => { setView(v); try { localStorage.setItem(PLAN_VIEW_KEY, v) } catch { /* private mode */ } }

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('tab')
    if (wanted === 'saved') setTab('saved')
  }, [])

  useEffect(() => {
    let live = true
    setRows(null)
    setError(null)
    fetch(`/api/trip-plans?kind=${tab}${archived && tab === 'plan' ? '&archived=1' : ''}`)
      .then(r => r.json())
      .then(j => { if (live) { if (j?.success) setRows(j.data); else setError(j?.error || msg('Could not load the plans')) } })
      .catch(() => { if (live) setError(msg('Could not load the plans')) })
    return () => { live = false }
  }, [tab, archived, reload])

  const matching = useMemo(() => (rows ?? []).filter(r => planMatches(r, query)), [rows, query])
  useEffect(() => { setPage(1) }, [tab, archived, query])
  const paged = pageOf(matching, page, pageSize)
  const shown = paged.rows

  // Delete from the list, as the plan's own page does (same question, same words).
  const remove = async (r: PlanRow) => {
    const saved = tab === 'saved'
    if (!(await dialog.confirm({
      title: saved ? t('Delete the saved plan “{name}”?', { name: nameOf(r) }) : t('Delete “{name}”?', { name: nameOf(r) }),
      message: saved ? t('Plans already started from it keep their days.') : t('This cannot be undone. A trip already priced from it stays.'),
      confirmText: t('Delete'),
      variant: 'danger',
    }))) return
    setBusy(`del:${r.id}`)
    try {
      const res = await fetch(`/api/trip-plans/${r.id}`, { method: 'DELETE' })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.success) throw new Error(t(j?.error || 'Could not delete the plan'))
      setRows(list => (list ?? []).filter(x => x.id !== r.id))
      showToast('success', t('Plan deleted'))
    } catch (e) {
      showToast('error', (e as Error).message)
    } finally {
      setBusy(null)
    }
  }
  const DeleteButton = ({ r, small }: { r: PlanRow; small?: boolean }) => (isViewer ? null : (
    <button type="button" onClick={e => { e.preventDefault(); e.stopPropagation(); void remove(r) }} disabled={busy !== null}
      title={t('Delete')} aria-label={t('Delete {name}', { name: nameOf(r) })}
      className={`shrink-0 inline-flex items-center justify-center rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-40 ${small ? 'p-1' : 'p-1.5'}`}>
      {busy === `del:${r.id}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
    </button>
  ))

  const create = async (body: Record<string, unknown>, key: string) => {
    setBusy(key)
    try {
      const res = await fetch('/api/trip-plans', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.success) throw new Error(t(j?.error || 'Could not start the plan'))
      router.push(`/trip-plans/${j.data.id}`)
    } catch (e) {
      showToast('error', (e as Error).message)
      setBusy(null)
    }
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{t('Trip plans')}</h1>
          <p className="text-sm text-gray-500 mt-1">{t('The programme without a price. Agree it with the customer, then price it in the Quote Builder.')}</p>
        </div>
        {!isViewer && (
          <button onClick={() => setStarting(true)} disabled={busy !== null}
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50">
            <Plus className="w-4 h-4" /> {t('New plan')}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5">
          {([['plan', msg('Trip plans')], ['saved', msg('Saved plans')]] as const).map(([k, label]) => (
            <button key={k} onClick={() => { setTab(k); setQuery('') }}
              className={`px-3 py-1.5 text-sm rounded-md ${tab === k ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>{t(label)}</button>
          ))}
        </div>
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={t('Search by name, city or “5 days”')}
            aria-label={t('Search plans')} className="w-full h-9 pl-8 pr-3 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" />
        </div>
        {tab === 'plan' && (
          <label className="inline-flex items-center gap-1.5 text-sm text-gray-600">
            <input type="checkbox" checked={archived} onChange={e => setArchived(e.target.checked)} /> {t('Show archived')}
          </label>
        )}
        <div className="inline-flex shrink-0 rounded-lg border border-gray-200 bg-white p-0.5 sm:ml-auto" role="group" aria-label={t('How plans are shown')}>
          {([['cards', msg('Cards'), LayoutGrid], ['table', msg('Table'), Table2], ['compact', msg('Compact'), List]] as const).map(([v, label, Icon]) => (
            <button key={v} type="button" onClick={() => chooseView(v)} aria-pressed={view === v} title={t(label)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm ${view === v ? 'bg-primary-50 text-primary-700 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}>
              <Icon className="h-4 w-4" aria-hidden /><span className="hidden sm:inline">{t(label)}</span>
            </button>
          ))}
        </div>
      </div>

      {error && <LoadError what={t('the plans')} onRetry={() => setReload(n => n + 1)} />}
      {!error && rows === null && <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-gray-400" /></div>}
      {!error && rows !== null && matching.length === 0 && (
        <div className="py-16 text-center text-sm text-gray-500 bg-white border border-dashed border-gray-200 rounded-xl">
          {query.trim() ? t('No plan matches your search.') : tab === 'plan'
            ? t('No trip plans yet. Click New plan and paste a conversation, or choose Plan first on a WhatsApp chat or an email in the inbox.')
            : t('No saved plans yet. Open a plan and click Save for reuse.')}
        </div>
      )}

      {shown.length > 0 && view === 'table' && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-gray-50 text-xs font-medium uppercase tracking-wide text-gray-500">
              <tr>
                <th className="text-left px-4 py-2.5">{t('Name')}</th>
                {tab === 'plan' && <th className="text-left px-3 py-2.5">{t('Customer')}</th>}
                {tab === 'plan' && <th className="text-left px-3 py-2.5">{t('Status')}</th>}
                <th className="text-left px-3 py-2.5">{t('Cities')}</th>
                <th className="text-right px-3 py-2.5">{t('Days')}</th>
                {tab === 'plan' && <th className="text-left px-3 py-2.5">{t('Start')}</th>}
                <th className="text-right px-3 py-2.5">{t('Travellers')}</th>
                <th className="text-left px-3 py-2.5">{t('Hotels')}</th>
                {tab === 'saved' && <th className="text-right px-3 py-2.5">{t('Used')}</th>}
                {!isViewer && <th className="px-4 py-2.5"><span className="sr-only">{t('Actions')}</span></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {shown.map(r => {
                const days = cleanDays(r.days)
                const st = STATUS[r.status] ?? STATUS.draft
                const open = () => router.push(`/trip-plans/${r.id}`)
                return (
                  <tr key={r.id} onClick={open} className="cursor-pointer hover:bg-gray-50">
                    <td className="px-4 py-2.5 font-medium text-gray-900">
                      <Link href={`/trip-plans/${r.id}`} onClick={e => e.stopPropagation()} className="hover:text-primary-700">{nameOf(r)}</Link>
                      {r.status === 'archived' && <Archive className="inline w-3.5 h-3.5 ml-1.5 text-gray-400" aria-label={t('Archived')} />}
                    </td>
                    {tab === 'plan' && <td className="px-3 py-2.5 text-gray-700">{r.client_name || <span className="text-gray-400">—</span>}</td>}
                    {tab === 'plan' && <td className="px-3 py-2.5"><span className={`whitespace-nowrap text-[11px] font-medium border rounded px-1.5 py-0.5 ${st.cls}`}>{t(st.label)}</span></td>}
                    <td className="px-3 py-2.5 text-gray-700">{planCities(days).join(', ') || <span className="text-gray-400">{t('No cities yet')}</span>}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-gray-700">{days.length}</td>
                    {tab === 'plan' && <td className="px-3 py-2.5 whitespace-nowrap text-gray-700">{r.start_date ? day(r.start_date) : <span className="text-gray-400">—</span>}</td>}
                    <td className="px-3 py-2.5 text-right tabular-nums text-gray-700">{planPax(r.adults, r.child_ages) || <span className="text-gray-400">—</span>}</td>
                    <td className="px-3 py-2.5 text-gray-700">{r.hotel_level ? t(tier.labelFor(r.hotel_level)) : <span className="text-gray-400">—</span>}</td>
                    {tab === 'saved' && <td className="px-3 py-2.5 text-right whitespace-nowrap text-gray-700">{tn(r.times_used, { one: '{count} time', other: '{count} times' })}</td>}
                    {!isViewer && (
                      <td className="px-4 py-2 text-right whitespace-nowrap">
                        {tab === 'saved' && <button onClick={e => { e.stopPropagation(); void create({ from_saved_id: r.id, source: 'manual' }, r.id) }} disabled={busy !== null}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1 text-xs font-medium border border-gray-300 rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50">
                          {busy === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />} {t('Start a plan from it')}
                        </button>}
                        <span className="inline-block align-middle ml-1"><DeleteButton r={r} small /></span>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {shown.length > 0 && view === 'compact' && (
        <ul className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
          {shown.map(r => {
            const days = cleanDays(r.days)
            const st = STATUS[r.status] ?? STATUS.draft
            const facts = [planCities(days).join(', ') || t('No cities yet'), daysText(days.length), r.start_date ? day(r.start_date) : '', tab === 'saved' ? t('used {count}×', { count: r.times_used }) : ''].filter(Boolean).join(' · ')
            return (
              <li key={r.id} className="flex items-center gap-3 px-4 py-2">
                <Link href={`/trip-plans/${r.id}`} className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2 group">
                  <span className="font-medium text-sm text-gray-900 group-hover:text-primary-700 truncate max-w-full">{nameOf(r)}</span>
                  {tab === 'plan' && r.client_name && <span className="text-sm text-gray-600 truncate">{r.client_name}</span>}
                  <span className="text-xs text-gray-500 truncate">{facts}</span>
                </Link>
                {tab === 'plan' && <span className={`shrink-0 text-[11px] font-medium border rounded px-1.5 py-0.5 ${st.cls}`}>{t(st.label)}</span>}
                {tab === 'saved' && !isViewer && (
                  <button onClick={() => create({ from_saved_id: r.id, source: 'manual' }, r.id)} disabled={busy !== null} title={t('Start a plan from it')} aria-label={t('Start a plan from {name}', { name: nameOf(r) })}
                    className="shrink-0 inline-flex items-center gap-1 px-2 py-1 text-xs font-medium border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50">
                    {busy === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}<span className="hidden sm:inline">{t('Start a plan')}</span>
                  </button>
                )}
                <DeleteButton r={r} small />
              </li>
            )
          })}
        </ul>
      )}

      {shown.length > 0 && view === 'cards' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(r => {
            const days = cleanDays(r.days)
            const pax = planPax(r.adults, r.child_ages)
            const st = STATUS[r.status] ?? STATUS.draft
            return (
              <div key={r.id} className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col">
                <Link href={`/trip-plans/${r.id}`} className="block group flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-medium text-gray-900 group-hover:text-primary-700">{nameOf(r)}</h2>
                    {tab === 'plan' && <span className={`shrink-0 text-[11px] font-medium border rounded px-1.5 py-0.5 ${st.cls}`}>{t(st.label)}</span>}
                  </div>
                  {tab === 'plan' && r.client_name && <p className="text-sm text-gray-600 mt-0.5">{r.client_name}</p>}
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500">
                    <span className="inline-flex items-center gap-1"><Map className="w-3.5 h-3.5" />{planCities(days).join(', ') || t('No cities yet')}</span>
                    <span>{daysText(days.length)}</span>
                    {r.start_date && <span className="inline-flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" />{day(r.start_date)}</span>}
                    {pax && <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" />{pax}</span>}
                    {r.hotel_level && <span>{t('Hotels')}: {t(tier.labelFor(r.hotel_level))}</span>}
                    {tab === 'saved' && <span className="inline-flex items-center gap-1"><BookmarkCheck className="w-3.5 h-3.5" />{tn(r.times_used, { one: 'Used {count} time', other: 'Used {count} times' })}</span>}
                    {r.status === 'archived' && <span className="inline-flex items-center gap-1"><Archive className="w-3.5 h-3.5" />{t('Archived')}</span>}
                  </div>
                </Link>
                {!isViewer && (
                  <div className="mt-3 flex items-center justify-between gap-2">
                    {tab === 'saved' ? (
                      <button onClick={() => create({ from_saved_id: r.id, source: 'manual' }, r.id)} disabled={busy !== null}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50">
                        {busy === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />} {t('Start a plan from it')}
                      </button>
                    ) : <span />}
                    <DeleteButton r={r} />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
      {matching.length > 0 && (
        <div className="mt-3 bg-white border border-gray-200 rounded-xl">
          <PageBar page={paged.page} pages={paged.pages} first={paged.first} last={paged.last} total={paged.total} pageSize={pageSize}
            onPage={setPage} onPageSize={choosePageSize} what={t('Plans')} frame="" />
        </div>
      )}

      {starting && (
        <NewPlanDialog startingEmpty={busy === 'new'} onEmpty={c => create({ source: 'manual', ...(c?.id ? { client_id: c.id } : {}), ...(c?.name ? { client_name: c.name } : {}) }, 'new')} onClose={() => setStarting(false)} />
      )}
    </div>
  )
}
