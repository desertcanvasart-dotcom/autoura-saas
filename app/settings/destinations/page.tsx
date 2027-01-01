'use client'

// ============================================
// Settings → Destinations
// ============================================
// P1b: which countries this tenant operates, which one is the default, and
// the per-destination generation brief. The catalog
// itself is GLOBAL and self-serve — a tenant can add a country or a city the
// catalog does not know yet, and every other tenant can then select it.
// Writes go through /api/destination-catalog/manage (admin-gated).

import { useState, useEffect, useCallback } from 'react'
import {
  Plus,
  Star,
  ChevronDown,
  ChevronRight,
  Loader2,
  AlertCircle,
  Check,
  X,
} from 'lucide-react'
import { useRole } from '@/hooks/useRole'
import type { CatalogDestination } from '@/hooks/useDestinationCities'
import { clearDestinationCache } from '@/hooks/useDestinationCities'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'

interface Notice {
  kind: 'success' | 'error' | 'warning'
  text: string
}

export default function DestinationSettingsPage() {
  const { t, tn } = useI18n()
  const { isAdmin } = useRole()
  const [catalog, setCatalog] = useState<CatalogDestination[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null) // action key in flight
  const [notice, setNotice] = useState<Notice | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)

  // Generation-brief drafts per catalog_id
  const [briefDraft, setBriefDraft] = useState<Record<string, string>>({})

  // Add-country / add-city form state
  const [showAddCountry, setShowAddCountry] = useState(false)
  const [countryForm, setCountryForm] = useState({ country_code: '', name: '' })
  const [cityForms, setCityForms] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/destination-catalog')
      const json = await res.json()
      if (json?.success) setCatalog(json.data)
      else setNotice({ kind: 'error', text: json?.error || msg('Failed to load destinations') })
    } catch {
      setNotice({ kind: 'error', text: msg('Failed to load destinations') })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const act = async (key: string, payload: Record<string, unknown>, okText?: string) => {
    setBusy(key)
    setNotice(null)
    try {
      const res = await fetch('/api/destination-catalog/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!json?.success) {
        setNotice({ kind: 'error', text: t(json?.error || 'Request failed') })
        return false
      }
      if (json.warning) setNotice({ kind: 'warning', text: t(json.warning) })
      else if (okText) setNotice({ kind: 'success', text: okText })
      clearDestinationCache() // dropdowns everywhere pick up the change
      await load()
      return true
    } catch {
      setNotice({ kind: 'error', text: t('Request failed') })
      return false
    } finally {
      setBusy(null)
    }
  }

  const saveBrief = async (d: CatalogDestination) => {
    await act(`voice-${d.id}`, {
      action: 'update_destination',
      catalog_id: d.id,
      generation_brief: briefDraft[d.id] ?? d.generation_brief ?? '',
    }, t('Saved'))
  }

  const addCity = async (d: CatalogDestination) => {
    const name = (cityForms[d.id] ?? '').trim()
    if (!name) return
    const ok = await act(`city-${d.id}`, {
      action: 'add_city',
      catalog_id: d.id,
      name,
    }, t('{name} added', { name }))
    if (ok) setCityForms(prev => ({ ...prev, [d.id]: '' }))
  }

  const addCountry = async () => {
    if (!countryForm.country_code.trim() || !countryForm.name.trim()) return
    const ok = await act('add-country', {
      action: 'add_country',
      country_code: countryForm.country_code.trim(),
      name: countryForm.name.trim(),
    }, t('{name} added and selected', { name: countryForm.name.trim() }))
    if (ok) {
      setCountryForm({ country_code: '', name: '' })
      setShowAddCountry(false)
    }
  }

  const selected = catalog.filter(d => d.selected)

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
      <p className="mb-6 text-xs text-gray-500">
        {t('The default destination and each destination’s brief are kept here but not used anywhere yet.')}
      </p>

      {notice && (
        <div className={`mb-4 flex items-start gap-2 rounded-lg border p-3 text-sm ${
          notice.kind === 'success' ? 'bg-green-50 border-green-200 text-green-800'
          : notice.kind === 'warning' ? 'bg-amber-50 border-amber-200 text-amber-800'
          : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {notice.kind === 'success' ? <Check className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}
          <span>{t(notice.text)}</span>
          <button onClick={() => setNotice(null)} className="ml-auto shrink-0 opacity-60 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {!isAdmin && !loading && (
        <div className="mb-4 rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-600">
          {t('Viewing only — an admin can change destination settings.')}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-gray-500 py-12 justify-center">
          <Loader2 className="w-5 h-5 animate-spin" /> {t('Loading…')}
        </div>
      ) : catalog.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-600">
          {t('The destination catalog is not available yet (database migration pending). City dropdowns keep working with the built-in Egypt list in the meantime.')}
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-200">
          {catalog.map(d => {
            const isOpen = expanded === d.id
            return (
              <div key={d.id}>
                <div className="p-4 flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={d.selected}
                    disabled={!isAdmin || busy !== null}
                    onChange={() =>
                      act(
                        `sel-${d.id}`,
                        { action: d.selected ? 'deselect_destination' : 'select_destination', catalog_id: d.id },
                        d.selected ? t('{name} removed', { name: d.name }) : t('{name} selected', { name: d.name })
                      )
                    }
                    className="h-4 w-4 rounded border-gray-300 text-primary-500 focus:ring-primary-500"
                  />
                  <button
                    className="flex items-center gap-2 min-w-0 text-left flex-1"
                    onClick={() => setExpanded(isOpen ? null : d.id)}
                  >
                    {isOpen ? <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" /> : <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />}
                    <span className="font-medium text-gray-900">{d.name}</span>
                    <span className="text-xs text-gray-400 uppercase">{d.country_code}</span>
                    <span className="text-xs text-gray-400">· {tn(d.cities.length, { one: '{count} city', other: '{count} cities' })}</span>
                  </button>
                  {d.is_default ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-primary-500/10 text-[#4a5c35] border border-primary-500/30">
                      <Star className="w-3 h-3 fill-current" /> {t('Default', undefined, 'destination')}
                    </span>
                  ) : d.selected && isAdmin ? (
                    <button
                      onClick={() => act(`def-${d.id}`, { action: 'set_default', catalog_id: d.id }, t('{name} is now the default', { name: d.name }))}
                      disabled={busy !== null}
                      className="text-xs text-gray-500 hover:text-primary-500 border border-gray-200 rounded px-2 py-0.5"
                    >
                      {t('Make default')}
                    </button>
                  ) : null}
                </div>

                {isOpen && (
                  <div className="px-4 pb-4 pl-11 space-y-4">
                    {/* Cities */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-xs font-medium text-gray-600">
                          {t('Cities you sell')}
                          <span className="font-normal text-gray-400"> · {t('{count} of {total}', { count: d.cities.length, total: d.all_cities.length })}</span>
                        </p>
                        {isAdmin && d.selected && d.all_cities.length > 0 && (
                          <span className="text-xs text-gray-400">
                            <button onClick={() => act(`focus-${d.id}`, { action: 'set_cities', catalog_id: d.id, city_ids: null }, t('Every city'))} disabled={busy !== null} className="hover:text-primary-500">{t('All')}</button>
                            {' · '}
                            <button onClick={() => {
                              // It replaces the whole selection with the first city: ask when that drops a choice.
                              if (d.cities.length > 1 && d.cities.length < d.all_cities.length && !window.confirm(tn(d.cities.length - 1, { one: 'Keep only {city}? Your other {count} chosen city will be unticked.', other: 'Keep only {city}? Your other {count} chosen cities will be unticked.' }, { city: d.all_cities[0].name }))) return
                              act(`focus-${d.id}`, { action: 'set_cities', catalog_id: d.id, city_ids: [d.all_cities[0].id] }, t('Pick the cities you sell'))
                            }} disabled={busy !== null} className="hover:text-primary-500">{t('Just one')}</button>
                          </span>
                        )}
                      </div>
                      {d.all_cities.length === 0 ? (
                        <p className="text-sm text-gray-400">{t('No cities yet — add the ones you operate.')}</p>
                      ) : isAdmin && d.selected ? (
                        /* Every catalog city as a chip; the ones you sell are filled. A
                           country with no focus shows every chip filled. */
                        <div className="flex flex-wrap gap-1.5">
                          {d.all_cities.map(c => {
                            const on = d.cities.some(x => x.id === c.id)
                            const next = on
                              ? d.cities.filter(x => x.id !== c.id).map(x => x.id!)
                              : [...d.cities.map(x => x.id!), c.id!]
                            return (
                              <button
                                key={c.id}
                                type="button"
                                disabled={busy !== null || (on && d.cities.length === 1)}
                                title={on && d.cities.length === 1 ? t('Keep at least one city') : on ? t('Stop offering') : t('Offer this city')}
                                onClick={() => act(`focus-${d.id}`, { action: 'set_cities', catalog_id: d.id, city_ids: next })}
                                className={`px-2 py-0.5 rounded-full text-xs border transition-colors disabled:opacity-60 ${on ? 'bg-primary-500 text-white border-primary-500' : 'bg-white text-gray-500 border-gray-300 hover:border-primary-500 hover:text-primary-500'}`}
                              >
                                {c.name}
                              </button>
                            )
                          })}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-600 leading-relaxed">
                          {d.cities.map(c => c.name).join(' · ')}
                        </p>
                      )}
                      {isAdmin && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <input
                            value={cityForms[d.id] ?? ''}
                            onChange={e => setCityForms(prev => ({ ...prev, [d.id]: e.target.value }))}
                            placeholder={t('City name')}
                            className="px-2 py-1 text-sm border border-gray-300 rounded-md w-40"
                          />
                          <button
                            onClick={() => addCity(d)}
                            disabled={busy !== null || !(cityForms[d.id] ?? '').trim()}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-sm text-white bg-primary-500 rounded-md hover:bg-primary-700 disabled:opacity-50"
                          >
                            {busy === `city-${d.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                            {t('Add city')}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Generation brief — only meaningful for selected destinations */}
                    {d.selected && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">
                            {t('Generation brief')}
                          </label>
                          <textarea
                            value={briefDraft[d.id] ?? d.generation_brief ?? ''}
                            onChange={e => setBriefDraft(prev => ({ ...prev, [d.id]: e.target.value }))}
                            disabled={!isAdmin}
                            rows={3}
                            placeholder={t('How itineraries for this destination should read — tone, pacing, must-mention practicalities…')}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                          />
                        </div>
                        {isAdmin && (
                          <button
                            onClick={() => saveBrief(d)}
                            disabled={busy !== null}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 disabled:opacity-50"
                          >
                            {busy === `voice-${d.id}` && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            {t('Save brief')}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Self-serve: add a country the catalog does not know yet */}
      {isAdmin && !loading && catalog.length > 0 && (
        <div className="mt-4">
          {showAddCountry ? (
            <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('ISO code')}</label>
                <input
                  value={countryForm.country_code}
                  onChange={e => setCountryForm(f => ({ ...f, country_code: e.target.value.toUpperCase() }))}
                  placeholder={t('JO')}
                  maxLength={2}
                  className="px-2 py-1.5 text-sm border border-gray-300 rounded-md w-16 uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('Country name')}</label>
                <input
                  value={countryForm.name}
                  onChange={e => setCountryForm(f => ({ ...f, name: e.target.value }))}
                  placeholder={t('Jordan')}
                  className="px-2 py-1.5 text-sm border border-gray-300 rounded-md w-44"
                />
              </div>
              <button
                onClick={addCountry}
                disabled={busy !== null || !countryForm.country_code.trim() || !countryForm.name.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 disabled:opacity-50"
              >
                {busy === 'add-country' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                {t('Add country')}
              </button>
              <button
                onClick={() => setShowAddCountry(false)}
                className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700"
              >
                {t('Cancel')}
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowAddCountry(true)}
              className="inline-flex items-center gap-1.5 text-sm text-primary-500 hover:text-primary-700"
            >
              <Plus className="w-4 h-4" /> {t("Add a country that isn't listed")}
            </button>
          )}
        </div>
      )}

      {selected.length > 0 && (
        <p className="mt-6 text-xs text-gray-400">
          {t('Cities added here are shared across the whole catalog — every agency using this country benefits. Removing a destination hides it from your dropdowns but keeps existing rates and itineraries untouched.')}
        </p>
      )}
    </div>
  )
}
