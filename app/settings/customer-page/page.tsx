'use client'

// ============================================
// Settings → Customer pages
// ============================================
// The look of the pages your customers open — the quote page and the
// itinerary share page — so they match your own website and a customer never
// wonders whose page this is (owner, 2026-12-04). Stored in
// tenants.customer_page (migration 498); lib/customer-page/look.ts decides
// what each field means and what an empty one falls back to.

import { msg } from '@/lib/i18n/core'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { useEffect, useMemo, useState, useRef } from 'react'
import { Plus, Trash2, Save, Globe } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { useTenant } from '@/app/contexts/TenantContext'
import { myTripsUrl } from '@/lib/traveller-links'
import {
  resolveCustomerLook, lookCssVars, CUSTOMER_FONT_KEYS, CUSTOMER_FONTS,
  type CustomerLook, type CustomerPalette, type StoredLook, type CustomerFontKey,
} from '@/lib/customer-page/look'
import { MAX_STANDARD_LINES } from '@/lib/customer-page/standard-lines'
import { lookFonts } from '@/components/customer-page/fonts'
import s from '@/components/customer-page/customer-page.module.css'
import { useI18n } from '@/components/i18n/LanguageProvider'

const PALETTE_FIELDS: Array<{ key: keyof CustomerPalette; label: string; hint: string }> = [
  { key: 'primary', label: msg('Main colour'), hint: msg('Headings, buttons, links') },
  { key: 'accent', label: msg('Accent'), hint: msg('Small labels above headings') },
  { key: 'ink', label: msg('Text'), hint: msg('Body text') },
  { key: 'surface', label: msg('Background'), hint: msg('The page') },
  { key: 'band', label: msg('Second background'), hint: msg('Bands across the page') },
  { key: 'dark', label: msg('Dark band'), hint: msg('Footer') },
  { key: 'onDark', label: msg('Text on dark'), hint: msg('Footer text') },
]

type Line = { heading: string; text: string; vehicleOnly: boolean }

type Form = {
  palette: Partial<CustomerPalette>
  fonts: Partial<Record<'display' | 'body' | 'ui', CustomerFontKey>>
  corners?: 'square' | 'rounded'
  logoUrl: string
  websiteUrl: string
  heroImageUrl: string
  footerNote: string
  whatsapp: string
  reviewUrl: string
  nav: Array<{ label: string; url: string }>
  travellerAccounts: boolean
  hotelNamesAfterDeposit: boolean
  alwaysIncluded: Line[]
  neverIncluded: Line[]
}

const toLines = (list: StoredLook['alwaysIncluded']): Line[] =>
  (list ?? []).map(l => ({ heading: l.heading, text: l.text ?? '', vehicleOnly: l.vehicleOnly === true }))

const toForm = (st: StoredLook): Form => ({
  palette: { ...(st.palette ?? {}) },
  fonts: { ...(st.fonts ?? {}) },
  corners: st.corners,
  logoUrl: st.logoUrl ?? '',
  websiteUrl: st.websiteUrl ?? '',
  heroImageUrl: st.heroImageUrl ?? '',
  footerNote: st.footerNote ?? '',
  whatsapp: st.whatsapp ?? '',
  reviewUrl: st.reviewUrl ?? '',
  nav: st.nav ?? [],
  travellerAccounts: st.travellerAccounts === true,
  hotelNamesAfterDeposit: st.hotelNamesAfterDeposit === true,
  alwaysIncluded: toLines(st.alwaysIncluded),
  neverIncluded: toLines(st.neverIncluded),
})

/** Only what was set: an empty field falls back (Settings → Company, then defaults). */
function toStored(f: Form): StoredLook {
  const out: StoredLook = {}
  const palette = Object.fromEntries(Object.entries(f.palette).filter(([, v]) => v))
  if (Object.keys(palette).length) out.palette = palette
  const fonts = Object.fromEntries(Object.entries(f.fonts).filter(([, v]) => v))
  if (Object.keys(fonts).length) out.fonts = fonts
  if (f.corners) out.corners = f.corners
  for (const k of ['logoUrl', 'websiteUrl', 'heroImageUrl', 'footerNote', 'whatsapp', 'reviewUrl'] as const) {
    if (f[k].trim()) out[k] = f[k].trim()
  }
  const nav = f.nav.filter(l => l.label.trim() && l.url.trim()).map(l => ({ label: l.label.trim(), url: l.url.trim() }))
  if (nav.length) out.nav = nav
  if (f.travellerAccounts) out.travellerAccounts = true
  if (f.hotelNamesAfterDeposit) out.hotelNamesAfterDeposit = true
  for (const k of ['alwaysIncluded', 'neverIncluded'] as const) {
    const lines = f[k].filter(l => l.heading.trim()).map(l => ({
      heading: l.heading.trim(),
      ...(l.text.trim() ? { text: l.text.trim() } : {}),
      ...(l.vehicleOnly ? { vehicleOnly: true } : {}),
    }))
    if (lines.length) out[k] = lines
  }
  return out
}

export default function CustomerPageSettings() {
  const { t } = useI18n()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [canWrite, setCanWrite] = useState(false)
  const [base, setBase] = useState<CustomerLook | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  // The trip address (tenants.customer_page.pageHost) saves on its own: the
  // server checks it reaches this app first (api/settings/customer-page/address).
  const [savedHost, setSavedHost] = useState<string | null>(null)
  const [hostInput, setHostInput] = useState('')
  const [savingHost, setSavingHost] = useState(false)
  const { tenant } = useTenant()
  const myTrips = useMemo(() => {
    const id = (tenant as { id?: string } | null)?.id
    if (!id) return null
    return savedHost ? myTripsUrl(`https://${savedHost}`, id, true) : myTripsUrl(typeof window === 'undefined' ? '' : window.location.origin, id, false)
  }, [tenant, savedHost])

  // The latest words, for a load that must not run again when they change.
  const latestT = useRef(t)
  useEffect(() => { latestT.current = t })

  useEffect(() => {
    fetch('/api/settings/customer-page').then(r => r.json()).then(d => {
      if (!d.success) throw new Error(latestT.current(d.error || msg('Could not load')))
      setForm(toForm(d.data.stored ?? {}))
      const host = typeof d.data.stored?.pageHost === 'string' ? d.data.stored.pageHost : null
      setSavedHost(host)
      setHostInput(host ?? '')
      setBase(d.data.look)
      setCanWrite(!!d.data.canWrite)
    }).catch(e => showToast('error', (e as Error).message)).finally(() => setLoading(false))
  }, [])

  // The preview: what is typed here over the company's own details. The
  // server's resolved look stands in for the company row (name, colour, logo).
  const preview = useMemo(() => {
    if (!form || !base) return null
    return resolveCustomerLook({
      tenant: {
        company_name: base.companyName, logo_url: base.logoUrl, company_website: base.websiteUrl,
        contact_email: base.email, company_phone: base.phone,
        primary_color: base.palette.primary, secondary_color: base.palette.accent,
        customer_page: toStored(form),
      },
    })
  }, [form, base])

  const set = (patch: Partial<Form>) => setForm(f => (f ? { ...f, ...patch } : f))

  const save = async () => {
    if (!form) return
    setSaving(true)
    try {
      const res = await fetch('/api/settings/customer-page', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(toStored(form)),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(t(data.error || 'Could not save'))
      showToast('success', t('Saved. Your quote and itinerary pages now use this look.'))
    } catch (e) {
      showToast('error', (e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const saveHost = async (next: string | null) => {
    setSavingHost(true)
    try {
      const res = await fetch('/api/settings/customer-page/address', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pageHost: next }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.text ? t(data.text, { address: data.address }) : t(data.error || 'Could not save the address'))
      setSavedHost(data.pageHost ?? null)
      setHostInput(data.pageHost ?? '')
      showToast('success', data.pageHost
        ? t('Saved. Links you send from now on use {address}.', { address: data.pageHost })
        : t('Removed. Links you send from now on use the Autoura address.'))
    } catch (e) {
      showToast('error', (e as Error).message)
    } finally {
      setSavingHost(false)
    }
  }

  if (loading || !form || !preview) {
    return <div className="px-4 sm:px-6 lg:px-8 py-6 text-sm text-gray-500">{t('Loading…')}</div>
  }

  const fonts = lookFonts(preview)
  const input = 'mt-1 block w-full rounded-md border-gray-300 text-sm disabled:bg-gray-50'
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-7xl">
      {/* The Settings frame shows the title and description (lib/nav/config.ts). */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-sm text-gray-600 max-w-2xl">
            {t('The look of the pages your customers open: the quote page you send with (or instead of) the PDF, and the itinerary page. Match your own website, so they know it is you. Anything left empty uses your company colour and logo.')}
          </p>
        </div>
        {canWrite && (
          <button onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50">
            <Save className="h-4 w-4" />{saving ? t('Saving…') : t('Save')}
          </button>
        )}
      </div>

      <section className="mb-6 bg-white rounded-lg border border-gray-200 p-4">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Globe className="h-4 w-4 text-gray-500" />{t('Trip address')}</h2>
        <p className="mt-1 text-xs text-gray-600 max-w-3xl">
          <SentenceWith text={t('The address on the quote and trip pages you send, under your own website, for example {example}. It has to be connected first: ask Autoura to add it, then add the DNS record we give you at your domain provider. Saving checks that the address opens your pages. Links you already sent keep working.')} parts={{ example: <span className="font-mono">{'trips.yourwebsite.com'}</span> }} />
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            className="w-80 max-w-full rounded-md border-gray-300 text-sm font-mono disabled:bg-gray-50"
            value={hostInput}
            placeholder={'trips.yourwebsite.com'}
            disabled={!canWrite || savingHost}
            onChange={e => setHostInput(e.target.value)}
            aria-label={t('Trip address')}
          />
          {canWrite && (
            <button
              type="button"
              onClick={() => saveHost(hostInput.trim() || null)}
              disabled={savingHost || hostInput.trim() === (savedHost ?? '')}
              className="rounded-md bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
            >{savingHost ? t('Checking…') : t('Save address')}</button>
          )}
          {canWrite && savedHost && (
            <button type="button" onClick={() => saveHost(null)} disabled={savingHost} className="rounded-md px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-50">{t('Remove')}</button>
          )}
        </div>
        <p className="mt-2 text-xs text-gray-500">
          {savedHost ? <SentenceWith text={t('Links you send now use {address}.')} parts={{ address: <span className="font-mono">https://{savedHost}</span> }} /> : t('No address yet: links you send use the Autoura address.')}
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <fieldset disabled={!canWrite} className="space-y-6">
          <section className="bg-white rounded-lg border border-gray-200 p-4">
            <h2 className="text-sm font-semibold text-gray-900">{t('Colours')}</h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {PALETTE_FIELDS.map(({ key, label, hint }) => (
                <label key={key} className="text-xs text-gray-600">
                  <span className="font-medium text-gray-800">{t(label)}</span> · {t(hint)}
                  <div className="mt-1 flex items-center gap-2">
                    <input type="color" value={form.palette[key] ?? preview.palette[key]} onChange={e => set({ palette: { ...form.palette, [key]: e.target.value } })} className="h-8 w-10 rounded border border-gray-300" />
                    <input className="block w-full rounded-md border-gray-300 text-xs font-mono" value={form.palette[key] ?? ''} placeholder={preview.palette[key]}
                      onChange={e => set({ palette: { ...form.palette, [key]: e.target.value || undefined } })} />
                  </div>
                </label>
              ))}
            </div>
          </section>

          <section className="bg-white rounded-lg border border-gray-200 p-4">
            <h2 className="text-sm font-semibold text-gray-900">{t('Typefaces and shape')}</h2>
            <div className="mt-3 grid grid-cols-3 gap-3">
              {([['display', msg('Headings')], ['body', msg('Text')], ['ui', msg('Labels and buttons')]] as const).map(([key, label]) => (
                <label key={key} className="text-xs text-gray-600">{t(label)}
                  <select className={input} value={form.fonts[key] ?? ''} onChange={e => set({ fonts: { ...form.fonts, [key]: (e.target.value || undefined) as CustomerFontKey | undefined } })}>
                    <option value="">{t('Default ({name})', { name: CUSTOMER_FONTS[preview.fonts[key]] })}</option>
                    {CUSTOMER_FONT_KEYS.map(k => <option key={k} value={k}>{CUSTOMER_FONTS[k]}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <label className="mt-3 block text-xs text-gray-600">{t('Corners')}
              <select className={input} value={form.corners ?? ''} onChange={e => set({ corners: (e.target.value || undefined) as Form['corners'] })}>
                <option value="">{t('Default (rounded)')}</option>
                <option value="square">{t('Square')}</option>
                <option value="rounded">{t('Rounded')}</option>
              </select>
            </label>
          </section>

          <section className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
            <h2 className="text-sm font-semibold text-gray-900">{t('Logo, website and contact')}</h2>
            {([
              ['logoUrl', msg('Logo address (https://…)'), msg('The logo in your website header')],
              ['websiteUrl', msg('Website'), msg('Your logo links here')],
              ['heroImageUrl', msg('Main picture (https://…)'), msg('Used at the top of a page when the trip has no photo of its own')],
              ['whatsapp', msg('WhatsApp number for customers'), msg('For "Ask a question"; else your company phone')],
              ['footerNote', msg('Footer line'), msg('Licence, registration, memberships')],
              ['reviewUrl', msg('Review link (https://…)'), msg('Google, TripAdvisor or your own page: offered on the trip page after the trip')],
            ] as const).map(([key, label, hint]) => (
              <label key={key} className="block text-xs text-gray-600">{t(label)}
                <input className={input} value={form[key]} placeholder={t(hint)} onChange={e => set({ [key]: e.target.value } as Partial<Form>)} />
              </label>
            ))}
          </section>

          <section className="bg-white rounded-lg border border-gray-200 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-gray-900">{t('My trips')}</h2>
            <label className="flex items-start gap-2 text-sm text-gray-700">
              <input type="checkbox" className="mt-0.5" checked={form.travellerAccounts} onChange={e => set({ travellerAccounts: e.target.checked })} />
              <span>{t('Let your travellers sign in to see all their trips with you: coming up, now, past, and open proposals. They get a 6-digit code by email, no password.')}</span>
            </label>
            {form.travellerAccounts && myTrips && (
              <p className="text-xs text-gray-500"><SentenceWith text={t('Their sign-in page, once saved: {address}. Add it to your website.')} parts={{ address: <span className="font-mono text-gray-700 break-all">{myTrips}</span> }} /></p>
            )}
          </section>

          <section className="bg-white rounded-lg border border-gray-200 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-gray-900">{t('Hotel names')}</h2>
            <label className="flex items-start gap-2 text-sm text-gray-700">
              <input type="checkbox" className="mt-0.5" checked={form.hotelNamesAfterDeposit} onChange={e => set({ hotelNamesAfterDeposit: e.target.checked })} />
              <span>{t('Show hotel and Nile cruise names only after the deposit is paid. Before that, your customers see the category: “4-star hotel in Cairo”, “5-star Nile cruise”.')}</span>
            </label>
            <p className="text-xs text-gray-500">{t('Stars come from each rate’s level: budget 3-star, standard 4-star, deluxe 5-star, luxury 5-star luxury. Applies to the quote page, the share page, both PDFs and AI reply drafts. Your team always sees the names. To show names on one trip, tick “Show hotel names on this trip” when you send it.')}</p>
          </section>

          <section className="bg-white rounded-lg border border-gray-200 p-4 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-gray-900">{t('Included and not included')}</h2>
              <p className="text-xs text-gray-500 mt-0.5">{t('Lines added to every trip, on the quote page, the trip page, the quote PDF and the itinerary PDF. What each trip’s own services include is listed already. A line named like one already there replaces it. Write them in English: they are translated and approved with each quote. Links you already sent change too.')}</p>
            </div>
            {([['alwaysIncluded', msg('Always included'), msg('Bottled water'), msg('One bottle per person each day.')], ['neverIncluded', msg('Never included'), msg('Drinks at restaurants'), msg('Unless clearly stated as included.')]] as const).map(([key, title, exHeading, exText]) => {
              const lines = form[key]
              const change = (i: number, patch: Partial<Line>) => set({ [key]: lines.map((x, j) => (j === i ? { ...x, ...patch } : x)) } as Partial<Form>)
              return (
                <div key={key} role="group" aria-label={t(title)}>
                  <p className="text-xs font-medium text-gray-800">{t(title)}</p>
                  <div className="mt-2 space-y-3">
                    {lines.map((l, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <input className="block w-full rounded-md border-gray-300 text-sm" maxLength={80} placeholder={t(exHeading)} aria-label={t('{title}, line {n}', { title: t(title), n: i + 1 })} value={l.heading} onChange={e => change(i, { heading: e.target.value })} />
                          <input className="block w-full rounded-md border-gray-300 text-sm" maxLength={240} placeholder={t('{example} (optional)', { example: t(exText) })} aria-label={t('{title}, explanation {n}', { title: t(title), n: i + 1 })} value={l.text} onChange={e => change(i, { text: e.target.value })} />
                          <label className="flex items-center gap-2 text-xs text-gray-600">
                            <input type="checkbox" checked={l.vehicleOnly} onChange={e => change(i, { vehicleOnly: e.target.checked })} />
                            {t('Only on trips with a vehicle')}
                          </label>
                        </div>
                        <button type="button" onClick={() => set({ [key]: lines.filter((_, j) => j !== i) } as Partial<Form>)} className="rounded p-2 text-gray-400 hover:bg-gray-100" aria-label={t('Remove {name}', { name: l.heading || t('line') })}><Trash2 className="h-4 w-4" /></button>
                      </div>
                    ))}
                    {lines.length < MAX_STANDARD_LINES && (
                      <button type="button" onClick={() => set({ [key]: [...lines, { heading: '', text: '', vehicleOnly: false }] } as Partial<Form>)} className="inline-flex items-center gap-1 text-sm text-primary-600 hover:underline"><Plus className="h-4 w-4" />{t('Add a line')}</button>
                    )}
                  </div>
                </div>
              )
            })}
          </section>

          <section className="bg-white rounded-lg border border-gray-200 p-4">
            <h2 className="text-sm font-semibold text-gray-900">{t('Header links')}</h2>
            <p className="text-xs text-gray-500 mt-0.5">{t('Up to 5 links to pages of your website, as in its own header.')}</p>
            <div className="mt-3 space-y-2">
              {form.nav.map((l, i) => (
                <div key={i} className="flex gap-2">
                  <input className="w-1/3 rounded-md border-gray-300 text-sm" placeholder={t('Label')} value={l.label}
                    onChange={e => set({ nav: form.nav.map((x, j) => j === i ? { ...x, label: e.target.value } : x) })} />
                  <input className="flex-1 rounded-md border-gray-300 text-sm" placeholder="https://…" value={l.url}
                    onChange={e => set({ nav: form.nav.map((x, j) => j === i ? { ...x, url: e.target.value } : x) })} />
                  <button type="button" onClick={() => set({ nav: form.nav.filter((_, j) => j !== i) })} className="rounded p-2 text-gray-400 hover:bg-gray-100" aria-label={t('Remove link')}><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
              {form.nav.length < 5 && (
                <button type="button" onClick={() => set({ nav: [...form.nav, { label: '', url: '' }] })} className="inline-flex items-center gap-1 text-sm text-primary-600 hover:underline"><Plus className="h-4 w-4" />{t('Add a link')}</button>
              )}
            </div>
          </section>
        </fieldset>

        {/* Preview, in the page's own stylesheet */}
        <div className="lg:sticky lg:top-4 self-start">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">{t('Preview')}</p>
          <div className="overflow-hidden rounded-lg border border-gray-200 shadow-sm">
            <div className={`${s.page} ${fonts.className}`} style={{ ...lookCssVars(preview), ...fonts.style, minHeight: 0, fontSize: 15 }}>
              <div className={s.header} style={{ position: 'static' }}>
                <div className={`${s.container} ${s.headerInner}`} style={{ height: 60 }}>
                  <span className={s.brand}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- the company's own logo */}
                    {preview.logoUrl && <img className={s.brandLogo} src={preview.logoUrl} alt="" />}
                    <span className={s.brandName}>{preview.companyName}</span>
                  </span>
                  <span className={`${s.button} ${s.buttonSmall}`} style={{ marginLeft: 'auto' }}>{t('Accept this quote')}</span>
                </div>
              </div>
              <div className={s.container} style={{ padding: '28px 24px' }}>
                <p className={s.eyebrow}>{t('Your quote · Q-2026-0001')}</p>
                <h2 className={s.display} style={{ fontSize: '2.4rem' }}>{t('Cairo, Luxor and the Nile')}</h2>
                <p className={s.lede} style={{ fontSize: '1rem' }}>{t('Dear Sarah, here is the trip we have planned for you.')}</p>
                <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
                  <span className={s.button}>{t('Accept this quote')}</span>
                  <span className={s.buttonGhost}>{t('Ask a question')}</span>
                </div>
              </div>
              <div className={s.band} style={{ padding: '20px 24px' }}>
                <div className={s.priceCard} style={{ padding: 20 }}>
                  <div className={s.priceBig} style={{ fontSize: '2rem' }}>$3,480.00</div>
                  <div className={`${s.small} ${s.muted}`}>{t('Total for 2 travellers')}</div>
                </div>
              </div>
              <div className={s.dark} style={{ padding: '20px 24px', fontSize: 13 }}>
                © {new Date().getFullYear()} {preview.companyName}{preview.footerNote ? ` · ${preview.footerNote}` : ''}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
