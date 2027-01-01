'use client'

// ============================================
// Settings → Seasonal premiums (C3.1)
// ============================================
// The operator's own seasons — not the suppliers'. A hotel's high season is
// already inside its rate; this is the judgement that a date sells out and is
// worth more, applied to the selling price after margin.

import { useCallback, useEffect, useState } from 'react'
import { Plus, Trash2, Loader2, AlertCircle, Check, X } from 'lucide-react'
import { useRole } from '@/hooks/useRole'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface SeasonDate {
  id: string
  start_date: string
  end_date: string
  label: string | null
}
interface Season {
  id: string
  name: string
  uplift_percent: number
  colour: string
  is_active: boolean
  dates: SeasonDate[]
}

export default function SeasonsPage() {
  const { t, tn, language, locale, date } = useI18n()
  // Managers price, so they edit the calendar too (the API and the sidebar
  // already let them; the page showed them "viewing only").
  const { isAdmin, isManager } = useRole()
  const canEdit = isAdmin || isManager
  const [seasons, setSeasons] = useState<Season[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const [available, setAvailable] = useState(true)

  const [newSeason, setNewSeason] = useState({ name: '', uplift_percent: '10' })
  const [dateForms, setDateForms] = useState<Record<string, { start: string; end: string; label: string }>>({})

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/pricing-seasons')
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) {
        setSeasons(data.seasons)
        setAvailable(true)
      } else {
        setAvailable(false)
      }
    } catch {
      setAvailable(false)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const act = async (key: string, payload: Record<string, unknown>, okText?: string) => {
    setBusy(key)
    setNotice(null)
    try {
      const res = await fetch('/api/pricing-seasons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!data.success) {
        setNotice({ ok: false, text: t(data.error || 'Request failed') })
        return false
      }
      if (okText) setNotice({ ok: true, text: okText })
      await load()
      return true
    } catch {
      setNotice({ ok: false, text: t('Request failed') })
      return false
    } finally {
      setBusy(null)
    }
  }

  const addSeason = async () => {
    if (!newSeason.name.trim()) return
    const ok = await act('new-season', {
      action: 'create_season',
      name: newSeason.name,
      // As typed: the server refuses a blank or a non-number (it was saved as 0%).
      uplift_percent: newSeason.uplift_percent,
    }, t('{name} added', { name: newSeason.name.trim() }))
    if (ok) setNewSeason({ name: '', uplift_percent: '10' })
  }

  const addDates = async (seasonId: string) => {
    const f = dateForms[seasonId]
    if (!f?.start || !f?.end) return
    const ok = await act(`dates-${seasonId}`, {
      action: 'add_dates',
      season_id: seasonId,
      start_date: f.start,
      end_date: f.end,
      label: f.label,
    }, t('Dates added'))
    if (ok) setDateForms(prev => ({ ...prev, [seasonId]: { start: '', end: '', label: '' } }))
  }

  const q = searchTerm.trim().toLowerCase()
  const filtered = q ? seasons.filter(s => s.name.toLowerCase().includes(q)) : seasons

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
      <p className="mb-6 text-xs text-gray-500">
        {t('A supplier’s high season is already priced into their rate — this premium is applied to the selling price after your margin. A departure inside two overlapping seasons takes the higher premium.')}
      </p>

      {notice && (
        <div className={`mb-4 flex items-start gap-2 rounded-lg border p-3 text-sm ${
          notice.ok ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {notice.ok ? <Check className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} className="ml-auto shrink-0 opacity-60 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {!canEdit && !loading && (
        <div className="mb-4 rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-600">
          {t('Viewing only — an admin or a manager can change the seasonal premiums.')}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-gray-500 py-12 justify-center">
          <Loader2 className="w-5 h-5 animate-spin" /> {t('Loading…')}
        </div>
      ) : !available ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-600">
          {t('Seasonal premiums are not available yet (database migration pending). Pricing runs without a premium until then.')}
        </div>
      ) : (
        <div className="space-y-3">
          {seasons.length === 0 && (
            <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
              {t('No seasons yet. Add one — for example “New Year” at +15% — then give it the dates it covers this year.')}
            </div>
          )}

          {seasons.length > 0 && (
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder={t('Search seasons…')}
              className="w-full md:w-80 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          )}

          {seasons.length > 0 && filtered.length === 0 && (
            <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-400 text-center">
              {t('No matches.')}
            </div>
          )}

          {filtered.map(s => (
            <div key={s.id} className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-gray-900">
                    {s.name}
                    <span className="ml-2 text-sm text-[#4a5c35]">+{language === 'en' ? s.uplift_percent : s.uplift_percent.toLocaleString(locale)}{language === 'en' ? '%' : ' %'}</span>
                    {!s.is_active && <span className="ml-2 text-xs text-gray-400">{t('(off)')}</span>}
                  </p>
                  <p className="text-xs text-gray-500">
                    {s.dates.length === 0
                      ? t('No dates yet — this season never applies until it has some.')
                      : tn(s.dates.length, { one: '{count} date range', other: '{count} date ranges' })}
                  </p>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        // The premium and the name can change without
                        // re-entering every date (delete was the only way).
                        const pct = window.prompt(t('Premium for {name} (%)', { name: s.name }), String(s.uplift_percent))
                        if (pct === null) return
                        const name = window.prompt(t('Name'), s.name)
                        if (name === null) return
                        act(`edit-${s.id}`, { action: 'update_season', id: s.id, name, uplift_percent: pct }, t('{name} updated', { name: name.trim() || s.name }))
                      }}
                      disabled={busy !== null}
                      className="text-xs text-gray-500 hover:text-primary-500 border border-gray-200 rounded px-2 py-0.5"
                    >
                      {t('Edit')}
                    </button>
                    <button
                      onClick={() => act(`toggle-${s.id}`, { action: 'update_season', id: s.id, is_active: !s.is_active }, s.is_active ? t('Season switched off') : t('Season switched on'))}
                      disabled={busy !== null}
                      className="text-xs text-gray-500 hover:text-primary-500 border border-gray-200 rounded px-2 py-0.5"
                    >
                      {s.is_active ? t('Switch off') : t('Switch on')}
                    </button>
                    <button
                      onClick={() => act(`del-${s.id}`, { action: 'delete_season', id: s.id }, t('{name} removed', { name: s.name }))}
                      disabled={busy !== null}
                      className="p-1 text-gray-400 hover:text-red-600"
                      title={t('Delete season and its dates')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {s.dates.length > 0 && (
                <ul className="mt-3 space-y-1">
                  {s.dates.map(d => (
                    <li key={d.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="text-gray-700">
                        {language === 'en' ? d.start_date : date(d.start_date)} → {language === 'en' ? d.end_date : date(d.end_date)}
                        {d.label && <span className="ml-2 text-xs text-gray-400">{d.label}</span>}
                      </span>
                      {canEdit && (
                        <button
                          onClick={() => act(`deldate-${d.id}`, { action: 'delete_dates', id: d.id }, t('Dates removed'))}
                          disabled={busy !== null}
                          className="text-xs text-gray-400 hover:text-red-600"
                        >
                          {t('Remove')}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {canEdit && (
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('From')}</label>
                    <input
                      type="date"
                      value={dateForms[s.id]?.start ?? ''}
                      onChange={e => setDateForms(p => ({ ...p, [s.id]: { ...(p[s.id] ?? { start: '', end: '', label: '' }), start: e.target.value } }))}
                      className="px-2 py-1.5 text-sm border border-gray-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('To', undefined, 'dates')}</label>
                    <input
                      type="date"
                      value={dateForms[s.id]?.end ?? ''}
                      onChange={e => setDateForms(p => ({ ...p, [s.id]: { ...(p[s.id] ?? { start: '', end: '', label: '' }), end: e.target.value } }))}
                      className="px-2 py-1.5 text-sm border border-gray-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Label (optional)')}</label>
                    <input
                      value={dateForms[s.id]?.label ?? ''}
                      onChange={e => setDateForms(p => ({ ...p, [s.id]: { ...(p[s.id] ?? { start: '', end: '', label: '' }), label: e.target.value } }))}
                      placeholder={t('e.g. New Year 2026/27')}
                      className="px-2 py-1.5 text-sm border border-gray-300 rounded-md w-44"
                    />
                  </div>
                  <button
                    onClick={() => addDates(s.id)}
                    disabled={busy !== null || !dateForms[s.id]?.start || !dateForms[s.id]?.end}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-sm text-white bg-primary-500 rounded-md hover:bg-primary-700 disabled:opacity-50"
                  >
                    {busy === `dates-${s.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    {t('Add dates')}
                  </button>
                </div>
              )}
            </div>
          ))}

          {canEdit && (
            <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('New season')}</label>
                <input
                  value={newSeason.name}
                  onChange={e => setNewSeason(s => ({ ...s, name: e.target.value }))}
                  placeholder={t('e.g. New Year')}
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-md w-48"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('Premium %')}</label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  step="0.5"
                  value={newSeason.uplift_percent}
                  onChange={e => setNewSeason(s => ({ ...s, uplift_percent: e.target.value }))}
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-md w-24"
                />
              </div>
              <button
                onClick={addSeason}
                disabled={busy !== null || !newSeason.name.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 disabled:opacity-50"
              >
                {busy === 'new-season' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                {t('Add season')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
