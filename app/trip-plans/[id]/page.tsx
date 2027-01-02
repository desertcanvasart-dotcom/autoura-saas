'use client'

// ============================================
// Trip plan editor
// ============================================
// docs/plans/TRIP-PLAN-FIRST.md, stage A. The days with no supplier and no
// price: city, night, sights, meals, travel, and the hotel level. Days come
// from the conversation (Plan first), from the day blocks, from a saved plan,
// or are typed. "Price this plan" saves, then opens the Pricing Grid with the
// days filled in (?plan=<id>); "Save for reuse" keeps a copy for next time.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowDown, ArrowLeft, ArrowUp, BookmarkPlus, Calculator, Check, ChevronDown, ChevronUp, Copy, Layers, Loader2,
  Plus, Save, Search, Send, Trash2, Archive, Undo2, X,
} from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import LoadError from '@/components/LoadError'
import { useRole } from '@/hooks/useRole'
import { useVocabulary } from '@/hooks/useVocabulary'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { showToast } from '@/app/contexts/ToastContext'
import ClientField from '@/components/trip-plans/ClientField'
import SendPlanDialog from '@/components/trip-plans/SendPlanDialog'
import PlanSendings from '@/components/trip-plans/PlanSendings'
import {
  cleanDays, dayDates, dayFromBlock, emptyDay, MAX_OPTIONS, optionLetter, planCities, planOptions, planText, shortDate,
  storeOptions, suggestedName, type BlockLike, type PlanDay, type PlanOption, type PlanRow,
} from '@/lib/trip-plans/core'

type Loaded = PlanRow & { priced: { id: string; itinerary_code: string | null } | null; contact: { email: string | null; phone: string | null } | null }
interface Form {
  name: string
  client_id: string | null
  client_name: string | null
  start_date: string
  adults: string
  child_ages: (number | null)[]
  hotel_level: string
  /** The option on screen's days. */
  days: PlanDay[]
  /** Every option (529); the one on screen keeps its days in days until saved or left. */
  options: PlanOption[]
  notes: string
}

const NO_HOTELS = 'none'
const MEAL = { breakfast: msg('Breakfast'), lunch: msg('Lunch'), dinner: msg('Dinner') }
const input = 'w-full h-9 px-3 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none'
const btn = 'inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-gray-300 rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50'

const toForm = (p: PlanRow): Form => ({
  name: p.name,
  client_id: p.client_id,
  client_name: p.client_name,
  start_date: p.start_date ?? '',
  adults: p.adults === null || p.adults === undefined ? '' : String(p.adults),
  child_ages: Array.isArray(p.child_ages) ? (p.child_ages as (number | null)[]) : [],
  hotel_level: p.hotel_level ?? '',
  days: cleanDays(p.days),
  options: planOptions(p),
  notes: p.notes ?? '',
})

/** Every option, the one on screen with its current days. */
const allOptions = (f: Form, active: number): PlanOption[] => f.options.map((o, i) => (i === active ? { ...o, days: f.days } : o))

const toBody = (f: Form, saved: boolean, active: number) => ({
  name: f.name,
  hotel_level: f.hotel_level || null,
  ...storeOptions(allOptions(f, active)),
  notes: f.notes || null,
  ...(saved ? {} : {
    client_id: f.client_id,
    client_name: f.client_name,
    start_date: f.start_date || null,
    adults: f.adults === '' ? null : Number(f.adults),
    child_ages: f.child_ages,
  }),
})

export default function TripPlanEditor() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { t, tn, language, date } = useI18n()
  const day = (iso: string | null) => (language === 'en' ? shortDate(iso) : date(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))
  const named = (o: { label: string }, k: number) => (o.label ? t('Option {letter}: {name}', { letter: optionLetter(k), name: o.label }) : t('Option {letter}', { letter: optionLetter(k) }))
  const daysText = (n: number) => tn(n, { one: '{count} day', other: '{count} days' })
  const dialog = useConfirmDialog()
  const { isViewer } = useRole()
  const tier = useVocabulary('tier')
  const [plan, setPlan] = useState<Loaded | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)
  const [open, setOpen] = useState<Record<number, boolean>>({})
  const [blockPicker, setBlockPicker] = useState<{ at: number } | null>(null)
  const [saveCopy, setSaveCopy] = useState<string | null>(null)
  const [showRequest, setShowRequest] = useState(false)
  const [showText, setShowText] = useState(false)
  const [suggestions, setSuggestions] = useState<PlanRow[]>([])
  const [sending, setSending] = useState(false)
  const [sentCount, setSentCount] = useState(0)
  const [active, setActive] = useState(0)

  useEffect(() => {
    let live = true
    setError(null)
    fetch(`/api/trip-plans/${id}`)
      .then(r => r.json())
      .then(j => {
        if (!live) return
        if (!j?.success) { setError(j?.error || msg('Could not load the plan')); return }
        setPlan(j.data)
        setForm(toForm(j.data))
        setActive(0)
        setDirty(false)
        const n = cleanDays(j.data.days).length
        // A short plan opens with its days unfolded; a long one folded.
        setOpen(Object.fromEntries(Array.from({ length: n }, (_, i) => [i, n <= 4])))
      })
      .catch(() => { if (live) setError(msg('Could not load the plan')) })
    return () => { live = false }
  }, [id, reload])

  const saved = plan?.kind === 'saved'
  const readOnly = isViewer

  // Saved plans that fit this one (same cities, about as long), offered while
  // the plan is new and has not come from one.
  const cities = useMemo(() => (form ? planCities(form.days) : []), [form])
  const cityKey = cities.join(',')
  useEffect(() => {
    if (!plan || saved || plan.from_saved_id || plan.status !== 'draft' || !cityKey) { setSuggestions([]); return }
    let live = true
    fetch(`/api/trip-plans?kind=saved&suggest=${encodeURIComponent(cityKey)}&days=${form?.days.length ?? 0}`)
      .then(r => r.json())
      .then(j => { if (live && j?.success) setSuggestions(j.data) })
      .catch(() => {})
    return () => { live = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan?.id, plan?.from_saved_id, saved, cityKey])

  // Leaving with unsaved changes: the browser asks.
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const change = useCallback((fn: (f: Form) => Form) => {
    setForm(f => (f ? fn(f) : f))
    setDirty(true)
  }, [])
  const setDay = (i: number, patch: Partial<PlanDay>) => change(f => ({ ...f, days: f.days.map((d, j) => (j === i ? { ...d, ...patch } : d)) }))

  const save = async (quiet = false): Promise<boolean> => {
    if (!form || !plan) return false
    setBusy('save')
    try {
      const res = await fetch(`/api/trip-plans/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(toBody(form, saved, active)) })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.success) throw new Error(t(j?.error || 'Could not save the plan'))
      setPlan(p => (p ? { ...p, ...j.data } : p))
      setDirty(false)
      if (!quiet) showToast('success', t('Plan saved'))
      return true
    } catch (e) {
      showToast('error', (e as Error).message)
      return false
    } finally {
      setBusy(null)
    }
  }

  const priceIt = async () => {
    if (!form) return
    if (!form.days.length) { showToast('warning', t('Add the days first.')); return }
    // With options, the one on screen is priced; say so when the customer chose another.
    const many = form.options.length > 1
    const chosen = plan?.chosen_option ?? null
    if (many && !(await dialog.confirm({
      title: t('Price {option}?', { option: named(form.options[active], active) }),
      message: chosen !== null && chosen !== active
        ? t('The customer chose {option}. Open that option to price it instead.', { option: named(form.options[chosen] ?? { label: '' }, chosen) })
        : t('Only this option is priced. The others stay in the plan.'),
      confirmText: t('Price this option'),
    }))) return
    if (plan?.priced && !(await dialog.confirm({
      title: t('Already priced'),
      message: t('This plan was priced as {trip}. Price it again as a new trip?', { trip: plan.priced.itinerary_code ?? t('a trip') }),
      confirmText: t('Price again'),
    }))) return
    if (dirty && !(await save(true))) return
    router.push(`/pricing-grid?plan=${id}${many ? `&option=${active}` : ''}`)
  }

  const openSend = async () => {
    if (!form?.days.length) { showToast('warning', t('Add the days first.')); return }
    if (dirty && !(await save(true))) return
    setSending(true)
  }
  const afterSend = () => {
    setSending(false)
    setSentCount(n => n + 1)
    // The plan shows Sent now.
    fetch(`/api/trip-plans/${id}`).then(r => r.json()).then(j => { if (j?.success) setPlan(p => (p ? { ...p, status: j.data.status } : p)) }).catch(() => {})
  }

  const keepForReuse = async () => {
    if (saveCopy === null) return
    if (dirty && !(await save(true))) return
    setBusy('copy')
    try {
      const res = await fetch(`/api/trip-plans/${id}/save-copy`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: saveCopy }) })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.success) throw new Error(t(j?.error || 'Could not save it for reuse'))
      setSaveCopy(null)
      showToast('success', t('Saved for reuse as “{name}”. Find it under Trip plans › Saved plans.', { name: j.data.name }))
    } catch (e) {
      showToast('error', (e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const startFromSaved = async () => {
    if (dirty && !(await save(true))) return
    setBusy('start')
    try {
      const res = await fetch('/api/trip-plans', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from_saved_id: id, source: 'manual' }) })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.success) throw new Error(t(j?.error || 'Could not start the plan'))
      router.push(`/trip-plans/${j.data.id}`)
    } catch (e) {
      showToast('error', (e as Error).message)
      setBusy(null)
    }
  }

  const takeSuggestion = async (s: PlanRow) => {
    if (!form) return
    if (form.days.length && !(await dialog.confirm({
      title: t('Use “{name}”?', { name: s.name }),
      message: t('Its days ({count}) replace those in this plan ({old}). The client, date and travellers stay. Save afterwards to keep it.', { count: cleanDays(s.days).length, old: form.days.length }),
      confirmText: t('Use its days'),
    }))) return
    change(f => ({ ...f, days: cleanDays(s.days), hotel_level: f.hotel_level || s.hotel_level || '', name: f.name && f.name !== suggestedName(f.days) ? f.name : s.name }))
    setSuggestions([])
    // Recorded now: the plan came from it, and the saved plan counts the use.
    fetch(`/api/trip-plans/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ used_saved_id: s.id }) })
      .then(r => r.json()).then(j => { if (j?.success) setPlan(p => (p ? { ...p, from_saved_id: s.id } : p)) }).catch(() => {})
  }

  const setStatus = async (status: 'archived' | 'draft') => {
    setBusy('status')
    try {
      const res = await fetch(`/api/trip-plans/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.success) throw new Error(t(j?.error || 'Could not change the plan'))
      setPlan(p => (p ? { ...p, status: j.data.status } : p))
      showToast('success', status === 'archived' ? t('Plan archived') : t('Plan taken out of the archive'))
    } catch (e) {
      showToast('error', (e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    if (!(await dialog.confirm({
      title: saved ? t('Delete this saved plan?') : t('Delete this plan?'),
      message: saved ? t('Plans already started from it keep their days.') : t('This cannot be undone. A trip already priced from it stays.'),
      confirmText: t('Delete'),
      variant: 'danger',
    }))) return
    setBusy('delete')
    const res = await fetch(`/api/trip-plans/${id}`, { method: 'DELETE' })
    const j = await res.json().catch(() => null)
    if (!res.ok || !j?.success) { showToast('error', t(j?.error || 'Could not delete the plan')); setBusy(null); return }
    setDirty(false)
    router.push(saved ? '/trip-plans?tab=saved' : '/trip-plans')
  }

  // Options (529): switching keeps the days of the one left; a new option starts as a copy.
  const foldFor = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, n <= 4]))
  const showOption = (k: number) => {
    if (!form || k === active) return
    const all = allOptions(form, active)
    setForm({ ...form, options: all, days: all[k].days })
    setActive(k)
    setOpen(foldFor(all[k].days.length))
  }
  const addOption = () => {
    if (!form || form.options.length >= MAX_OPTIONS) return
    const all = allOptions(form, active)
    const copy = { label: '', days: form.days.map(d => ({ ...d, sights: [...d.sights], meals: { ...d.meals } })) }
    change(f => ({ ...f, options: [...all, copy], days: copy.days }))
    setActive(all.length)
    showToast('success', t('{option} starts as a copy of this one. Change its days.', { option: named(copy, all.length) }))
  }
  const removeOption = async (k: number) => {
    if (!form || form.options.length < 2) return
    if (!(await dialog.confirm({ title: t('Remove {option}?', { option: named(form.options[k], k) }), message: t('Its days go with it. Save afterwards to keep the change.'), confirmText: t('Remove'), variant: 'danger' }))) return
    const all = allOptions(form, active).filter((_, i) => i !== k)
    change(f => ({ ...f, options: all, days: all[0].days }))
    setActive(0)
    setOpen(foldFor(all[0].days.length))
  }
  const renameOption = (k: number, label: string) => change(f => ({ ...f, options: f.options.map((o, i) => (i === k ? { ...o, label } : o)) }))

  const moveDay = (i: number, by: -1 | 1) => change(f => {
    const days = [...f.days]
    const j = i + by
    if (j < 0 || j >= days.length) return f
    ;[days[i], days[j]] = [days[j], days[i]]
    return { ...f, days }
  })
  const deleteDay = async (i: number) => {
    const d = form?.days[i]
    if (d && (d.title || d.description) && !(await dialog.confirm({ title: t('Remove day {n}?', { n: i + 1 }), message: d.title || t('This day has text.'), confirmText: t('Remove') }))) return
    change(f => ({ ...f, days: f.days.filter((_, j) => j !== i) }))
  }
  const addDay = (at: number, day: PlanDay = emptyDay()) => {
    change(f => {
      const days = [...f.days]
      // A new day starts in the city the trip is in by then.
      const prev = days[at - 1]
      days.splice(at, 0, day.city || !prev ? day : { ...day, city: prev.overnight || prev.city })
      return { ...f, days }
    })
    setOpen(o => {
      const next: Record<number, boolean> = {}
      Object.entries(o).forEach(([k, v]) => { const n = Number(k); next[n >= at ? n + 1 : n] = v })
      next[at] = true
      return next
    })
  }

  if (error) return <div className="p-6 max-w-5xl mx-auto"><LoadError what={t('the plan')} onRetry={() => setReload(n => n + 1)} /></div>
  if (!plan || !form) return <div className="py-24 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-gray-400" /></div>

  const dates = dayDates(saved ? null : form.start_date || null, form.days.length)
  const levelLabel = form.hotel_level === NO_HOTELS ? 'No hotels' : form.hotel_level ? tier.labelFor(form.hotel_level) : null
  const text = planText({ name: form.name, start_date: saved ? null : form.start_date || null, hotel_level_label: levelLabel, days: form.days, options: allOptions(form, active) })
  const many = form.options.length > 1

  return (
    <div className="p-6 max-w-5xl mx-auto pb-24">
      <Link href={saved ? '/trip-plans?tab=saved' : '/trip-plans'} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 mb-3">
        <ArrowLeft className="w-4 h-4" /> {saved ? t('Saved plans') : t('Trip plans')}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex-1 min-w-[260px]">
          <input value={form.name} onChange={e => change(f => ({ ...f, name: e.target.value }))} disabled={readOnly}
            placeholder={suggestedName(form.days)} aria-label={t('Plan name')}
            className="w-full text-2xl font-semibold text-gray-900 bg-transparent border-0 border-b border-transparent hover:border-gray-200 focus:border-primary-500 outline-none px-0" />
          <p className="text-sm text-gray-500 mt-1">
            {saved
              ? t('A saved plan: no customer, no dates. Start a plan from it for a customer.')
              : plan.status === 'priced' && plan.priced
                ? <>{t('Priced:')} <Link href={`/itineraries/${plan.priced.id}`} className="font-medium text-primary-700 underline">{plan.priced.itinerary_code ?? t('a trip')}</Link>. {t('You can still change the plan and price it again.')}</>
                : plan.status === 'archived' ? t('Archived.')
                  : plan.status === 'agreed' ? t('The customer agreed to this plan. Price it when ready.')
                    : plan.status === 'changes' ? t('The customer would like changes: see their note under Sent to the customer.')
                      : plan.status === 'sent' ? t('Sent to the customer, waiting for their answer. No price yet.')
                        : t('No price yet. Agree the days with the customer, then price it.')}
          </p>
        </div>
        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => save()} disabled={busy !== null || !dirty} className={btn}>
              {busy === 'save' ? <Loader2 className="w-4 h-4 animate-spin" /> : dirty ? <Save className="w-4 h-4" /> : <Check className="w-4 h-4" />}{dirty ? t('Save') : t('Saved')}
            </button>
            <button onClick={() => setSaveCopy(form.name || suggestedName(form.days))} disabled={busy !== null || !form.days.length} className={btn}
              title={t('Keep a copy, with no customer or dates, to start other plans from')}>
              <BookmarkPlus className="w-4 h-4" /> {t('Save for reuse')}
            </button>
            {saved ? (
              <button onClick={startFromSaved} disabled={busy !== null || !form.days.length}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50">
                {busy === 'start' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} {t('Start a plan from it')}
              </button>
            ) : (
              <>
              <button onClick={openSend} disabled={busy !== null || !form.days.length} className={btn}>
                <Send className="w-4 h-4" /> {t('Send plan')}
              </button>
              <button onClick={priceIt} disabled={busy !== null || !form.days.length}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50">
                <Calculator className="w-4 h-4" /> {t('Price this plan')}
              </button>
              </>
            )}
          </div>
        )}
      </div>

      {saveCopy !== null && (
        <div className="mb-4 p-3 bg-primary-50 border border-primary-200 rounded-xl flex flex-wrap items-end gap-2">
          <label className="flex-1 min-w-[240px]">
            <span className="block text-xs font-medium text-gray-700 mb-1">{t('Name of the saved plan (no customer or dates are kept)')}</span>
            <input autoFocus value={saveCopy} onChange={e => setSaveCopy(e.target.value)} className={input}
              onKeyDown={e => { if (e.key === 'Enter') keepForReuse(); if (e.key === 'Escape') setSaveCopy(null) }} />
          </label>
          <button onClick={keepForReuse} disabled={busy !== null} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg disabled:opacity-50">
            {busy === 'copy' ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookmarkPlus className="w-4 h-4" />} {t('Save')}
          </button>
          <button onClick={() => setSaveCopy(null)} className={btn}>{t('Cancel')}</button>
        </div>
      )}

      {suggestions.length > 0 && !readOnly && (
        <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-xl">
          <p className="text-sm font-medium text-amber-900 mb-2">{t('Saved plans that fit: {cities}', { cities: cities.join(', ') })}</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map(s => (
              <button key={s.id} onClick={() => takeSuggestion(s)} className="text-left px-3 py-2 text-sm bg-white border border-amber-200 rounded-lg hover:border-amber-400">
                <span className="font-medium text-gray-900">{s.name}</span>
                <span className="block text-xs text-gray-500">{daysText(cleanDays(s.days).length)} · {t('used {count}×', { count: s.times_used })}</span>
              </button>
            ))}
            <button onClick={() => setSuggestions([])} className="text-xs text-amber-800 underline px-2">{t('Not now')}</button>
          </div>
        </div>
      )}

      <section className="bg-white border border-gray-200 rounded-xl p-4 mb-4">
        <div className={`grid gap-3 ${saved ? 'sm:grid-cols-1 max-w-xs' : 'sm:grid-cols-2 lg:grid-cols-4'}`}>
          {!saved && (
            <>
              <ClientField value={form.client_id || form.client_name ? { id: form.client_id, name: form.client_name } : null} disabled={readOnly}
                onChange={c => change(f => ({ ...f, client_id: c?.id ?? null, client_name: c?.name ?? null }))} />
              <label>
                <span className="block text-xs font-medium text-gray-600 mb-1">{t('Arrival date')}</span>
                <input type="date" value={form.start_date} disabled={readOnly} onChange={e => change(f => ({ ...f, start_date: e.target.value }))} className={input} />
              </label>
              <label>
                <span className="block text-xs font-medium text-gray-600 mb-1">{t('Adults')}</span>
                <input type="number" min={0} max={500} value={form.adults} disabled={readOnly} onChange={e => change(f => ({ ...f, adults: e.target.value }))} className={input} />
              </label>
            </>
          )}
          <label>
            <span className="block text-xs font-medium text-gray-600 mb-1">{t('Hotel level')}</span>
            <select value={form.hotel_level} disabled={readOnly} onChange={e => change(f => ({ ...f, hotel_level: e.target.value }))} className={input}>
              <option value="">{t('Not chosen yet')}</option>
              <option value={NO_HOTELS}>{t('No hotels')}</option>
              {tier.items.map(x => <option key={x.key} value={x.key}>{t(x.label)}</option>)}
              {form.hotel_level && form.hotel_level !== NO_HOTELS && !tier.items.some(x => x.key === form.hotel_level) && <option value={form.hotel_level}>{tier.labelFor(form.hotel_level)}</option>}
            </select>
          </label>
        </div>
        {!saved && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-xs font-medium text-gray-600">{t('Children')}</span>
            {form.child_ages.map((a, i) => (
              <span key={i} className="inline-flex items-center gap-1 border border-gray-200 rounded-lg pl-2 pr-1 py-0.5">
                <input type="number" min={0} max={17} value={a ?? ''} disabled={readOnly} placeholder={t('age')} aria-label={t('Child {n} age', { n: i + 1 })}
                  onChange={e => change(f => ({ ...f, child_ages: f.child_ages.map((x, j) => (j === i ? (e.target.value === '' ? null : Number(e.target.value)) : x)) }))}
                  className="w-12 text-sm outline-none" />
                {!readOnly && <button onClick={() => change(f => ({ ...f, child_ages: f.child_ages.filter((_, j) => j !== i) }))} aria-label={t('Remove child')} className="p-0.5 text-gray-400 hover:text-gray-700"><X className="w-3.5 h-3.5" /></button>}
              </span>
            ))}
            {!readOnly && <button onClick={() => change(f => ({ ...f, child_ages: [...f.child_ages, null] }))} className="text-xs text-primary-700 font-medium hover:underline">{t('+ Add a child')}</button>}
          </div>
        )}
        <label className="block mt-3">
          <span className="block text-xs font-medium text-gray-600 mb-1">{t('Notes for the team (not shown to the customer)')}</span>
          <textarea value={form.notes} disabled={readOnly} rows={2} onChange={e => change(f => ({ ...f, notes: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" />
        </label>
        {plan.request_text && (
          <div className="mt-3">
            <button onClick={() => setShowRequest(v => !v)} className="inline-flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900">
              {showRequest ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />} {t("The customer's request")}
            </button>
            {showRequest && <pre className="mt-2 p-3 max-h-64 overflow-auto text-xs whitespace-pre-wrap bg-gray-50 border border-gray-200 rounded-lg font-sans">{plan.request_text}</pre>}
          </div>
        )}
      </section>

      <div className="mb-3 flex flex-wrap items-end gap-2">
        {form.options.map((o, k) => (
          <div key={k} className={`rounded-lg border px-3 py-1.5 ${k === active ? 'border-primary-400 bg-primary-50' : 'border-gray-200 bg-white'}`}>
            <button onClick={() => showOption(k)} className="text-left">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                {t('Option {letter}', { letter: optionLetter(k) })}{plan.chosen_option === k ? ` · ${t('customer’s choice')}` : ''}
              </span>
              {k !== active && <span className="block text-sm font-medium text-gray-900">{o.label || daysText((k === active ? form.days : o.days).length)}</span>}
            </button>
            {k === active && (
              <div className="flex items-center gap-1">
                <input value={o.label} disabled={readOnly} onChange={e => renameOption(k, e.target.value)} maxLength={80}
                  placeholder={many ? t('Name it: Nile cruise') : t('Name (optional)')} aria-label={t('Name of option {letter}', { letter: optionLetter(k) })}
                  className="w-44 text-sm font-medium bg-transparent outline-none border-b border-transparent focus:border-primary-500" />
                {many && !readOnly && <button onClick={() => removeOption(k)} aria-label={t('Remove this option')} className="p-0.5 text-gray-400 hover:text-red-600"><X className="w-3.5 h-3.5" /></button>}
              </div>
            )}
          </div>
        ))}
        {!readOnly && form.options.length < MAX_OPTIONS && form.days.length > 0 && (
          <button onClick={addOption} className="text-sm text-primary-700 font-medium hover:underline px-1 py-2" title={t('Another way of doing the trip; the customer picks one')}>
            {t('+ Add an option')}
          </button>
        )}
      </div>

      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-semibold text-gray-700">{many ? `${named(form.options[active], active)}: ` : ''}{daysText(form.days.length)}{cities.length ? ` · ${cities.join(', ')}` : ''}</h2>
        <div className="flex items-center gap-3 text-xs">
          <button onClick={() => setOpen(Object.fromEntries(form.days.map((_, i) => [i, true])))} className="text-gray-500 hover:text-gray-800">{t('Open all')}</button>
          <button onClick={() => setOpen({})} className="text-gray-500 hover:text-gray-800">{t('Fold all')}</button>
        </div>
      </div>

      <div className="space-y-2">
        {form.days.map((d, i) => (
          <div key={i} className="bg-white border border-gray-200 rounded-xl">
            <div className="flex items-center gap-2 px-3 py-2">
              <button onClick={() => setOpen(o => ({ ...o, [i]: !o[i] }))} className="flex-1 flex items-center gap-2 text-left min-w-0">
                {open[i] ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />}
                <span className="text-xs font-semibold text-gray-500 shrink-0">{t('Day {n}', { n: i + 1 })}{dates[i] ? ` · ${day(dates[i])}` : ''}</span>
                <span className="text-sm font-medium text-gray-900 truncate">{d.title || d.city || t('New day')}</span>
                {d.block_code && <span className="shrink-0 text-[10px] font-medium text-gray-500 border border-gray-200 rounded px-1">{d.block_code}</span>}
              </button>
              {!readOnly && (
                <div className="flex items-center gap-0.5 shrink-0">
                  <button onClick={() => moveDay(i, -1)} disabled={i === 0} aria-label={t('Move up')} className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30"><ArrowUp className="w-4 h-4" /></button>
                  <button onClick={() => moveDay(i, 1)} disabled={i === form.days.length - 1} aria-label={t('Move down')} className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30"><ArrowDown className="w-4 h-4" /></button>
                  <button onClick={() => deleteDay(i)} aria-label={t('Remove day')} className="p-1 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                </div>
              )}
            </div>
            {open[i] && (
              <div className="px-3 pb-3 grid gap-2 sm:grid-cols-3 border-t border-gray-100 pt-3">
                <Field label={t('Title')} className="sm:col-span-3"><input value={d.title} disabled={readOnly} onChange={e => setDay(i, { title: e.target.value })} className={input} placeholder={t('Giza Pyramids and the Sphinx')} /></Field>
                <Field label={t('City')}><input value={d.city} disabled={readOnly} onChange={e => setDay(i, { city: e.target.value })} className={input} /></Field>
                <Field label={t('Night in')}><input value={d.overnight} disabled={readOnly} onChange={e => setDay(i, { overnight: e.target.value })} className={input} placeholder={i === form.days.length - 1 ? t('Last day: none') : d.city || t('Same city')} /></Field>
                <Field label={t('Travel')}><input value={d.travel} disabled={readOnly} onChange={e => setDay(i, { travel: e.target.value })} className={input} placeholder={t('Flight Cairo to Aswan')} /></Field>
                <Field label={t('What they see (comma between each)')} className="sm:col-span-3">
                  <input value={d.sights.join(', ')} disabled={readOnly} className={input}
                    onChange={e => setDay(i, { sights: e.target.value.split(',').map(s => s.trimStart()).filter((s, k, all) => s || k === all.length - 1) })}
                    onBlur={() => setDay(i, { sights: d.sights.flatMap(s => s.split(/[、，]/)).map(s => s.trim()).filter(Boolean) })} />
                </Field>
                <Field label={t('The day in words')} className="sm:col-span-3">
                  <textarea value={d.description} disabled={readOnly} rows={3} onChange={e => setDay(i, { description: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" />
                </Field>
                <div className="sm:col-span-3 flex flex-wrap items-center gap-4 text-sm">
                  <span className="text-xs font-medium text-gray-600">{t('Meals')}</span>
                  {(['breakfast', 'lunch', 'dinner'] as const).map(m => (
                    <label key={m} className="inline-flex items-center gap-1.5">
                      <input type="checkbox" checked={d.meals[m]} disabled={readOnly} onChange={e => setDay(i, { meals: { ...d.meals, [m]: e.target.checked } })} /> {t(MEAL[m])}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {!readOnly && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={() => addDay(form.days.length)} className={btn}><Plus className="w-4 h-4" /> {t('Add a day')}</button>
          <button onClick={() => setBlockPicker({ at: form.days.length })} className={btn}><Layers className="w-4 h-4" /> {t('Add from day blocks')}</button>
        </div>
      )}

      {form.days.length > 0 && (
        <div className="mt-6">
          <button onClick={() => setShowText(v => !v)} className="inline-flex items-center gap-1 text-sm font-medium text-gray-600 hover:text-gray-900">
            {showText ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />} {t('The plan as text (to paste in WhatsApp)')}
          </button>
          {showText && (
            <div className="mt-2 relative">
              <pre className="p-3 max-h-96 overflow-auto text-xs whitespace-pre-wrap bg-white border border-gray-200 rounded-lg font-sans">{text}</pre>
              <button onClick={() => navigator.clipboard.writeText(text).then(() => showToast('success', t('Copied')), () => showToast('error', t('Could not copy')))}
                className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 text-xs border border-gray-300 bg-white rounded-md hover:bg-gray-50"><Copy className="w-3.5 h-3.5" /> {t('Copy')}</button>
            </div>
          )}
        </div>
      )}

      {!saved && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-gray-700 mb-2">{t('Sent to the customer')}</h2>
          <PlanSendings planId={id} refresh={sentCount} />
        </section>
      )}

      {sending && <SendPlanDialog planId={id} contact={plan.contact} onClose={() => setSending(false)} onSent={afterSend} />}

      {!readOnly && (
        <div className="mt-8 pt-4 border-t border-gray-200 flex flex-wrap gap-2">
          {!saved && (plan.status === 'archived'
            ? <button onClick={() => setStatus('draft')} disabled={busy !== null} className={btn}><Undo2 className="w-4 h-4" /> {t('Take out of the archive')}</button>
            : <button onClick={() => setStatus('archived')} disabled={busy !== null} className={btn}><Archive className="w-4 h-4" /> {t('Archive')}</button>)}
          <button onClick={remove} disabled={busy !== null} className={`${btn} text-red-700 border-red-200 hover:bg-red-50`}><Trash2 className="w-4 h-4" /> {t('Delete')}</button>
        </div>
      )}

      {blockPicker && (
        <BlockPicker onClose={() => setBlockPicker(null)} onPick={b => { addDay(blockPicker.at, dayFromBlock(b)); setBlockPicker(null) }} />
      )}
    </div>
  )
}

function Field({ label, className = '', children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={className}>
      <span className="block text-xs font-medium text-gray-600 mb-1">{label}</span>
      {children}
    </label>
  )
}

function BlockPicker({ onPick, onClose }: { onPick: (b: BlockLike) => void; onClose: () => void }) {
  const { t } = useI18n()
  const [blocks, setBlocks] = useState<(BlockLike & { is_active?: boolean })[] | null>(null)
  const [q, setQ] = useState('')
  useEffect(() => {
    fetch('/api/day-blocks').then(r => r.json())
      .then(j => setBlocks(j?.success ? (j.data.blocks as (BlockLike & { is_active?: boolean })[]).filter(b => b.is_active !== false) : []))
      .catch(() => setBlocks([]))
  }, [])
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = (blocks ?? []).filter(b => words.every(w => `${b.code} ${b.name} ${b.city ?? ''} ${(b.attractions ?? []).join(' ')}`.toLowerCase().includes(w)))
  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-start justify-center p-4 pt-20" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[70vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="p-3 border-b border-gray-200 flex items-center gap-2">
          <Search className="w-4 h-4 text-gray-400" />
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={t('Search day blocks by city, name or sight')} className="flex-1 text-sm outline-none"
            onKeyDown={e => { if (e.key === 'Escape') onClose() }} />
          <button onClick={onClose} aria-label={t('Close')} className="text-gray-400 hover:text-gray-700"><X className="w-4 h-4" /></button>
        </div>
        <div className="overflow-y-auto">
          {blocks === null && <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>}
          {blocks !== null && shown.length === 0 && <p className="p-4 text-sm text-gray-500">{blocks.length ? t('No block matches.') : t('You have no day blocks yet (Rates › Day blocks).')}</p>}
          {shown.map(b => (
            <button key={b.code} onClick={() => onPick(b)} className="w-full text-left px-4 py-2.5 border-b border-gray-50 hover:bg-gray-50">
              <span className="text-sm font-medium text-gray-900">{b.name}</span>
              <span className="block text-xs text-gray-500">{b.code} · {b.city}{b.to_city ? ` → ${b.to_city}` : ''}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
