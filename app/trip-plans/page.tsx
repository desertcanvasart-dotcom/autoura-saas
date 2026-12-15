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
import { Archive, BookmarkCheck, CalendarDays, Loader2, Map, Plus, Search, Users } from 'lucide-react'
import NewPlanDialog from '@/components/trip-plans/NewPlanDialog'
import LoadError from '@/components/LoadError'
import { useRole } from '@/hooks/useRole'
import { useVocabulary } from '@/hooks/useVocabulary'
import { showToast } from '@/app/contexts/ToastContext'
import { cleanDays, planCities, planMatches, planPax, shortDate, type PlanRow } from '@/lib/trip-plans/core'

type Tab = 'plan' | 'saved'
const STATUS: Record<string, { label: string; cls: string }> = {
  draft: { label: 'Not sent', cls: 'bg-gray-50 text-gray-700 border-gray-200' },
  sent: { label: 'Sent', cls: 'bg-blue-50 text-blue-800 border-blue-200' },
  changes: { label: 'Changes asked', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  agreed: { label: 'Agreed', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  priced: { label: 'Priced', cls: 'bg-green-50 text-green-800 border-green-200' },
  archived: { label: 'Archived', cls: 'bg-gray-100 text-gray-600 border-gray-200' },
}

export default function TripPlansPage() {
  const router = useRouter()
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

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab')
    if (t === 'saved') setTab('saved')
  }, [])

  useEffect(() => {
    let live = true
    setRows(null)
    setError(null)
    fetch(`/api/trip-plans?kind=${tab}${archived && tab === 'plan' ? '&archived=1' : ''}`)
      .then(r => r.json())
      .then(j => { if (live) { if (j?.success) setRows(j.data); else setError(j?.error || 'Could not load the plans') } })
      .catch(() => { if (live) setError('Could not load the plans') })
    return () => { live = false }
  }, [tab, archived, reload])

  const shown = useMemo(() => (rows ?? []).filter(r => planMatches(r, query)), [rows, query])

  const create = async (body: Record<string, unknown>, key: string) => {
    setBusy(key)
    try {
      const res = await fetch('/api/trip-plans', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.success) throw new Error(j?.error || 'Could not start the plan')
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
          <h1 className="text-2xl font-semibold text-gray-900">Trip plans</h1>
          <p className="text-sm text-gray-500 mt-1">The programme without a price. Agree it with the customer, then price it in the Quote Builder.</p>
        </div>
        {!isViewer && (
          <button onClick={() => setStarting(true)} disabled={busy !== null}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50">
            <Plus className="w-4 h-4" /> New plan
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5">
          {([['plan', 'Trip plans'], ['saved', 'Saved plans']] as const).map(([k, label]) => (
            <button key={k} onClick={() => { setTab(k); setQuery('') }}
              className={`px-3 py-1.5 text-sm rounded-md ${tab === k ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>{label}</button>
          ))}
        </div>
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by name, city or “5 days”"
            aria-label="Search plans" className="w-full h-9 pl-8 pr-3 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" />
        </div>
        {tab === 'plan' && (
          <label className="inline-flex items-center gap-1.5 text-sm text-gray-600">
            <input type="checkbox" checked={archived} onChange={e => setArchived(e.target.checked)} /> Show archived
          </label>
        )}
      </div>

      {error && <LoadError what="the plans" onRetry={() => setReload(n => n + 1)} />}
      {!error && rows === null && <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-gray-400" /></div>}
      {!error && rows !== null && shown.length === 0 && (
        <div className="py-16 text-center text-sm text-gray-500 bg-white border border-dashed border-gray-200 rounded-xl">
          {query.trim() ? 'No plan matches your search.' : tab === 'plan'
            ? 'No trip plans yet. Click New plan and paste a conversation, or use Parse › Plan first in the inbox.'
            : 'No saved plans yet. Open a plan and click Save for reuse.'}
        </div>
      )}

      {shown.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(r => {
            const days = cleanDays(r.days)
            const pax = planPax(r.adults, r.child_ages)
            const st = STATUS[r.status] ?? STATUS.draft
            return (
              <div key={r.id} className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col">
                <Link href={`/trip-plans/${r.id}`} className="block group flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-medium text-gray-900 group-hover:text-primary-700">{r.name || 'Untitled plan'}</h2>
                    {tab === 'plan' && <span className={`shrink-0 text-[11px] font-medium border rounded px-1.5 py-0.5 ${st.cls}`}>{st.label}</span>}
                  </div>
                  {tab === 'plan' && r.client_name && <p className="text-sm text-gray-600 mt-0.5">{r.client_name}</p>}
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500">
                    <span className="inline-flex items-center gap-1"><Map className="w-3.5 h-3.5" />{planCities(days).join(', ') || 'No cities yet'}</span>
                    <span>{days.length} day{days.length === 1 ? '' : 's'}</span>
                    {r.start_date && <span className="inline-flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" />{shortDate(r.start_date)}</span>}
                    {pax && <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" />{pax}</span>}
                    {r.hotel_level && <span>Hotels: {tier.labelFor(r.hotel_level)}</span>}
                    {tab === 'saved' && <span className="inline-flex items-center gap-1"><BookmarkCheck className="w-3.5 h-3.5" />Used {r.times_used} time{r.times_used === 1 ? '' : 's'}</span>}
                    {r.status === 'archived' && <span className="inline-flex items-center gap-1"><Archive className="w-3.5 h-3.5" />Archived</span>}
                  </div>
                </Link>
                {tab === 'saved' && !isViewer && (
                  <button onClick={() => create({ from_saved_id: r.id, source: 'manual' }, r.id)} disabled={busy !== null}
                    className="mt-3 self-start inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50">
                    {busy === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />} Start a plan from it
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
      {starting && (
        <NewPlanDialog startingEmpty={busy === 'new'} onEmpty={() => create({ source: 'manual' }, 'new')} onClose={() => setStarting(false)} />
      )}
    </div>
  )
}
