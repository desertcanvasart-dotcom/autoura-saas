'use client'

// ============================================
// Publish — the company's website at a glance
// ============================================
// docs/publish/PLAN.md §15 (overview). The site, whether its pages are in
// step with the records (sync health), its domains, and its tour pages per
// language: published or not, approved text or not. Managers add a tour's
// page here; the page itself is reviewed and published on its own screen.

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Globe, Plus, CheckCircle2, AlertTriangle, Clock, ExternalLink } from 'lucide-react'
import { useRole } from '@/hooks/useRole'
import { showToast } from '@/app/contexts/ToastContext'
import { SITE_LANGUAGE_CHOICES, capitalised, isWrittenLanguage, languageNameIn } from '@/lib/publish/languages'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'

interface Locale { id: string; language: string; slug: string; is_published: boolean; current_version_id: string | null }
interface PageRow { id: string; kind: string; tour_template_id: string | null; tour_templates: { template_name: string; is_active: boolean | null } | null; publish_page_locales: Locale[] }
interface Overview {
  site: null | { id: string; archetype: string; status: string; languages: string[]; companyName: string }
  health?: null | { status: string; last_success_at: string | null; last_error: string | null; lag_seconds: number }
  domains?: Array<{ hostname: string; kind: string; status: string }>
  pages?: PageRow[]
  toursWithoutPage?: Array<{ id: string; template_name: string }>
}

const ARCHETYPE: Record<string, string> = { private_journeys: msg('Private journeys'), transparent_value: msg('Transparent value'), modern: msg('Modern') }
const HEALTH: Record<string, { label: string; tone: string }> = {
  ok: { label: msg('In step with your records'), tone: 'bg-green-50 text-green-700 border-green-200' },
  lagging: { label: msg('Behind — changes are waiting'), tone: 'bg-amber-50 text-amber-800 border-amber-200' },
  failing: { label: msg('Not updating — we have been alerted'), tone: 'bg-red-50 text-red-700 border-red-200' },
  stalled: { label: msg('Stopped — we have been alerted'), tone: 'bg-red-50 text-red-700 border-red-200' },
}
const DOMAIN_STATE: Record<string, string> = { pending_dns: msg('pending dns'), verifying: msg('verifying'), failed: msg('failed') }

export default function PublishOverviewPage() {
  const { t, language, locale } = useI18n()
  const { isAdmin, isManager } = useRole()
  const canManage = isAdmin || isManager
  const [data, setData] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState('')

  // The loader keeps its identity when the language changes.
  const latestT = useRef(t)
  useEffect(() => { latestT.current = t })
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/publish/overview')
      const json = await res.json()
      if (!json.success) throw new Error(json.error)
      setData(json.data)
    } catch (e) {
      showToast('error', latestT.current(e instanceof Error ? e.message : msg('Could not load the website')))
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { load() }, [load])

  async function addPage() {
    if (!adding) return
    const res = await fetch('/api/publish/pages', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tourTemplateId: adding }) })
    const json = await res.json()
    if (!json.success) return showToast('error', t(json.error))
    showToast('success', t('Page added — review it and publish when ready'))
    setAdding('')
    load()
  }

  if (loading && !data) {
    return <div className="flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" /></div>
  }

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary-500/10 rounded-lg flex items-center justify-center"><Globe className="h-5 w-5 text-primary-500" /></div>
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{t('Publish')}</h1>
          <p className="text-sm text-gray-500">{t('Your tour pages, built from your tours and rates — prices always as they are in Autoura')}</p>
        </div>
      </div>

      {!data?.site ? (
        <div className="bg-white border border-gray-200 rounded-lg p-6 text-sm text-gray-600">
          {t('Publish is not switched on for your company yet. Your account manager sets up the site with you (archetype, brand, domain).')}
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <p className="text-xs uppercase tracking-wide text-gray-400">{t('Site')}</p>
              <p className="mt-1 font-medium text-gray-900">{t(ARCHETYPE[data.site.archetype] ?? data.site.archetype)}</p>
              <p className="text-sm text-gray-500">{data.site.status === 'live' ? t('Live') : data.site.status === 'draft' ? t('Not live yet') : t('Suspended')} · {data.site.languages.map(l => l.toUpperCase()).join(' + ')}</p>
              <SiteLanguages languages={data.site.languages} canManage={canManage} onDone={load} />
              <Link href="/publish/look" className="mt-2 block text-sm text-primary-500 hover:underline">{t('Look and feel — theme, colours, fonts →')}</Link>
              <Link href="/publish/embed" className="mt-1 block text-sm text-primary-500 hover:underline">{t('On your own website — show your tours there →')}</Link>
              <Link href="/publish/domains" className="mt-1 block text-sm text-primary-500 hover:underline">{t("Your website's address — domain, going public →")}</Link>
              <Link href="/publish/reviews" className="mt-1 block text-sm text-primary-500 hover:underline">{t('Google reviews — show your rating and reviews →')}</Link>
              {canManage && <a href="/api/publish/export" className="mt-1 block text-sm text-primary-500 hover:underline">{t('Download the whole website (zip) ↓')}</a>}
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <p className="text-xs uppercase tracking-wide text-gray-400">{t('Sync with your records')}</p>
              {data.health ? (
                <span className={`inline-block mt-2 text-sm px-2 py-1 rounded border ${HEALTH[data.health.status]?.tone ?? ''}`}>{t(HEALTH[data.health.status]?.label ?? data.health.status)}</span>
              ) : <p className="mt-1 text-sm text-gray-500">{t('Not enrolled')}</p>}
              {data.health?.last_success_at && <p className="mt-2 text-xs text-gray-500">{t('In step as of {when}', { when: new Date(data.health.last_success_at).toLocaleString(language === 'en' ? undefined : locale) })}</p>}
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <p className="text-xs uppercase tracking-wide text-gray-400">{t('Domains')}</p>
              {(data.domains ?? []).length === 0 ? <p className="mt-1 text-sm text-gray-500">{t('None yet')}</p> : (
                <ul className="mt-1 space-y-1 text-sm">
                  {data.domains!.map(d => (
                    <li key={d.hostname} className="flex items-center gap-2">
                      <a href={`https://${d.hostname}`} target="_blank" rel="noreferrer" className="text-primary-500 hover:underline inline-flex items-center gap-1">{d.hostname}<ExternalLink className="h-3 w-3" /></a>
                      <span className="text-xs text-gray-400">{d.kind === 'test' ? t('test', undefined, 'domain') : d.status === 'active' ? t('live', undefined, 'domain') : t(DOMAIN_STATE[d.status] ?? d.status, undefined, 'domain')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-gray-200">
              <h2 className="font-medium text-gray-900">{t('Tour pages')}</h2>
              {canManage && (data.toursWithoutPage ?? []).length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <select value={adding} onChange={e => setAdding(e.target.value)} className="text-sm border border-gray-300 rounded-md px-2 py-1.5 max-w-full sm:max-w-xs">
                    <option value="">{t('Add a page for a tour…')}</option>
                    {data.toursWithoutPage!.map(tour => <option key={tour.id} value={tour.id}>{tour.template_name}</option>)}
                  </select>
                  <button onClick={addPage} disabled={!adding} className="inline-flex items-center gap-1 text-sm px-3 py-1.5 rounded-md bg-primary-500 text-white disabled:opacity-40">
                    <Plus className="h-4 w-4" />{t('Add')}
                  </button>
                </div>
              )}
            </div>
            {(data.pages ?? []).filter(p => p.kind === 'tour').length === 0 ? (
              <p className="px-4 py-6 text-sm text-gray-500">{t('No tour pages yet.')}</p>
            ) : (
              <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-gray-400">
                  <tr><th className="px-4 py-2 font-medium">{t('Tour')}</th>{data.site.languages.map(l => <th key={l} className="px-4 py-2 font-medium">{l.toUpperCase()}</th>)}</tr>
                </thead>
                <tbody>
                  {data.pages!.filter(p => p.kind === 'tour').map(p => (
                    <tr key={p.id} className="border-t border-gray-100">
                      <td className="px-4 py-2">
                        <Link href={`/publish/pages/${p.id}`} className="text-gray-900 hover:text-primary-500 font-medium">{p.tour_templates?.template_name ?? t('A deleted tour')}</Link>
                        {p.tour_templates?.is_active === false && <span className="ml-2 text-xs text-amber-700">{t('tour switched off')}</span>}
                      </td>
                      {data.site!.languages.map(l => {
                        const loc = p.publish_page_locales.find(x => x.language === l)
                        if (!loc) return <td key={l} className="px-4 py-2 text-gray-400">—</td>
                        return (
                          <td key={l} className="px-4 py-2">
                            <Link href={`/publish/pages/${p.id}?lang=${l}`} className="inline-flex items-center gap-1.5">
                              {loc.is_published
                                ? <span className="inline-flex items-center gap-1 text-green-700"><CheckCircle2 className="h-4 w-4" />{t('Published')}</span>
                                : <span className="inline-flex items-center gap-1 text-gray-500"><Clock className="h-4 w-4" />{t('Not published')}</span>}
                              {!loc.current_version_id && <span className="inline-flex items-center gap-1 text-xs text-amber-700"><AlertTriangle className="h-3 w-3" />{t('no text yet')}</span>}
                            </Link>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

/** The website's languages: English first, then any number more (migration 477). */
function SiteLanguages({ languages, canManage, onDone }: { languages: string[]; canManage: boolean; onDone: () => void }) {
  const { t, tn, locale } = useI18n()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>(languages)
  const [busy, setBusy] = useState(false)
  useEffect(() => { setPicked(languages) }, [languages])
  if (!canManage) return null
  const choices = [...new Set([...SITE_LANGUAGE_CHOICES, ...languages])]
  const toggle = (l: string) => setPicked(p => p.includes(l) ? p.filter(x => x !== l) : [...p, l])
  async function save() {
    setBusy(true)
    try {
      const res = await fetch('/api/publish/site/languages', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ languages: picked }) })
      const json = await res.json()
      if (!json.success) throw new Error(json.error)
      const d = json.data as { pagesAdded: number; notWritten: string[]; warning: string | null }
      showToast(d.warning ? 'warning' : 'success', (d.warning && t(d.warning)) ?? (d.pagesAdded ? tn(d.pagesAdded, { one: 'Languages saved — {count} page version added, not yet published', other: 'Languages saved — {count} page versions added, not yet published' }) : t('Languages saved')))
      setOpen(false)
      onDone()
    } catch (e) {
      showToast('error', t(e instanceof Error ? e.message : 'Could not save the languages'))
    } finally {
      setBusy(false)
    }
  }
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="mt-2 block text-sm text-primary-500 hover:underline">{t('Languages — add or remove →')}</button>
  const unwritten = picked.filter(l => !isWrittenLanguage(l))
  return (
    <div className="mt-2 space-y-2 text-sm">
      <div className="flex flex-wrap gap-1">
        {choices.map(l => (
          <label key={l} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${picked.includes(l) ? 'border-primary-500 text-gray-900' : 'border-gray-200 text-gray-500'}`}>
            <input type="checkbox" checked={picked.includes(l)} disabled={l === 'en'} onChange={() => toggle(l)} className="h-3 w-3" />
            {capitalised(languageNameIn(l, locale))}
          </label>
        ))}
      </div>
      <p className="text-xs text-gray-500">{t('English is always first. Every page gets a version in each new language, not published until you publish it there; each language has its own price for a guide who speaks it.')}</p>
      {unwritten.length > 0 && <p className="text-xs text-amber-800">{t('Autoura does not write {languages} text yet: those pages carry facts and prices (and the data feed serves them); the text is yours to add.', { languages: new Intl.ListFormat(locale, { type: 'disjunction' }).format(unwritten.map(l => languageNameIn(l, locale))) })}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={save} disabled={busy} className="text-sm px-3 py-1.5 rounded-md bg-primary-500 text-white disabled:opacity-40">{busy ? t('Saving…') : t('Save languages')}</button>
        <button type="button" onClick={() => { setPicked(languages); setOpen(false) }} className="text-sm px-3 py-1.5 rounded-md border border-gray-300">{t('Cancel')}</button>
      </div>
    </div>
  )
}
