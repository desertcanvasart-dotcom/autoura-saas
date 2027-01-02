'use client'
// ============================================
// Publish — the website's look (brand studio)
// ============================================
// Redesign, operator 2026-10-27: modern by default, never forced gold or
// beige — each agency picks its theme, its colours and its fonts. A preview
// shows the choice as it is made; colours that would be hard to read are
// flagged here and refused on save (lib/publish/brand.ts, the same rules the
// website applies). Managers save; everyone on the team may look.

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, AlertTriangle, Palette as PaletteIcon } from 'lucide-react'
import { useRole } from '@/hooks/useRole'
import { showToast } from '@/app/contexts/ToastContext'
import { contrastRatio, readableOn, MIN_TEXT_CONTRAST, MIN_UI_CONTRAST } from '@/lib/publish/brand'
import { languageNameIn } from '@/lib/publish/languages'
import { HoursEditor, PeopleEditor, TeamPhoto, type Hours, type Person } from './AboutParts'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { msg } from '@/lib/i18n/core'

type Palette = { primary: string; accent: string; ink: string; surface: string }
interface Look {
  archetype: string
  stored: { website: string | null }
  resolved: { palette: Palette; fontPair: string }
  problems: string[]
  languages: string[]
  about: Record<string, string>
  headline: Record<string, string>
  foundedYear: number | null
  aboutHeadline: Record<string, string>
  teamPhoto: string | null
  people: Person[]
  hours: Hours | null
  footer: { legalEntity: string | null; termsUrl: string | null; privacyUrl: string | null; licenseNumber: string | null; address: string | null; whatsapp: string | null }
  choices: {
    archetypes: Array<{ key: string; defaults: { palette: Palette; fontPair: string } }>
    palettes: Array<{ key: string; label: string; palette: Palette }>
    fontPairs: Array<{ key: string; label: string; display: string; text: string }>
  }
}

const THEME_TEXT: Record<string, { label: string; text: string }> = {
  modern: { label: msg('Modern'), text: msg('Clean and photo-led: a gallery, key facts at a glance, a sticky price for each group size, FAQ and related tours.') },
  private_journeys: { label: msg('Private journeys'), text: msg('Quiet and editorial, for tailor-made trips: long itineraries, the price late, a consultation last.') },
  transparent_value: { label: msg('Transparent value'), text: msg('Price-led: clear prices and what they buy up front, WhatsApp to ask.') },
}
const COLOUR_LABEL: Record<keyof Palette, string> = { primary: msg('Main colour'), accent: msg('Accent'), ink: msg('Text'), surface: msg('Background') }
const HEX = /^#[0-9a-fA-F]{6}$/
/** The preview's sample price — an example, not a figure from your records. */
const samplePrice = (locale: string) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(841)

export default function PublishLookPage() {
  const { t, locale } = useI18n()
  const { isAdmin, isManager } = useRole()
  const canManage = isAdmin || isManager
  const [look, setLook] = useState<Look | null>(null)
  const [archetype, setArchetype] = useState('modern')
  const [palette, setPalette] = useState<Palette | null>(null)
  const [fontPair, setFontPair] = useState('sleek')
  const [website, setWebsite] = useState('')
  const [legal, setLegal] = useState({ entity: '', termsUrl: '', privacyUrl: '' })
  const [about, setAbout] = useState<Record<string, string>>({})
  const [headline, setHeadline] = useState<Record<string, string>>({})
  const [foundedYear, setFoundedYear] = useState('')
  const [aboutHeadline, setAboutHeadline] = useState<Record<string, string>>({})
  const [teamPhoto, setTeamPhoto] = useState<string | null>(null)
  const [people, setPeople] = useState<Person[]>([])
  const [hours, setHours] = useState<Hours | null>(null)
  const [saving, setSaving] = useState(false)

  // The loader keeps its identity when the language changes.
  const latestT = useRef(t)
  useEffect(() => { latestT.current = t })
  useEffect(() => {
    fetch('/api/publish/look').then(r => r.json()).then(j => {
      if (!j.success) throw new Error(j.error)
      setLook(j.data)
      setArchetype(j.data.archetype)
      setPalette(j.data.resolved.palette)
      setFontPair(j.data.resolved.fontPair)
      setWebsite(j.data.stored.website ?? '')
      setAbout(j.data.about ?? {})
      setHeadline(j.data.headline ?? {})
      setFoundedYear(j.data.foundedYear ? String(j.data.foundedYear) : '')
      setAboutHeadline(j.data.aboutHeadline ?? {})
      setTeamPhoto(j.data.teamPhoto ?? null)
      setPeople(j.data.people ?? [])
      setHours(j.data.hours ?? null)
      setLegal({ entity: j.data.footer.legalEntity ?? '', termsUrl: j.data.footer.termsUrl ?? '', privacyUrl: j.data.footer.privacyUrl ?? '' })
    }).catch(e => showToast('error', latestT.current(e instanceof Error ? e.message : msg('Could not load the look'))))
  }, [])

  const issues = useMemo(() => {
    if (!palette) return []
    const out: string[] = []
    const oneDecimal = (n: number) => n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    for (const k of Object.keys(COLOUR_LABEL) as Array<keyof Palette>) if (!HEX.test(palette[k])) out.push(t('{colour}: enter a colour as #RRGGBB.', { colour: t(COLOUR_LABEL[k]) }))
    if (out.length) return out
    const text = contrastRatio(palette.ink, palette.surface)
    if (text < MIN_TEXT_CONTRAST) out.push(t('Text on the background is hard to read ({ratio}:1, at least {least}:1 needed).', { ratio: oneDecimal(text), least: MIN_TEXT_CONTRAST.toLocaleString(locale) }))
    const ui = contrastRatio(palette.primary, palette.surface)
    if (ui < MIN_UI_CONTRAST) out.push(t('The main colour barely stands out from the background ({ratio}:1, at least {least}:1 needed).', { ratio: oneDecimal(ui), least: MIN_UI_CONTRAST.toLocaleString(locale) }))
    return out
  }, [palette, t, locale])

  if (!look || !palette) return <div className="flex items-center justify-center min-h-[400px]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" /></div>

  const font = look.choices.fontPairs.find(f => f.key === fontPair)
  const preset = look.choices.palettes.find(p => JSON.stringify(p.palette) === JSON.stringify(palette))?.key ?? 'custom'

  async function save() {
    setSaving(true)
    try {
      const res = await fetch('/api/publish/look', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ archetype, palette, fontPair, website, legal, about, headline, foundedYear: foundedYear.trim() || null, aboutHeadline, teamPhoto, people, hours }) })
      const j = await res.json()
      if (!j.success) throw new Error(j.error)
      showToast(j.data.warning ? 'warning' : 'success', (j.data.warning && t(j.data.warning)) ?? t('Saved — your website shows the new look now'))
    } catch (e) {
      showToast('error', t(e instanceof Error ? e.message : 'Could not save'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      <Link href="/publish" className="inline-flex items-center gap-1 text-sm text-primary-500"><ArrowLeft className="h-4 w-4" />{t('Publish')}</Link>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary-500/10 rounded-lg flex items-center justify-center"><PaletteIcon className="h-5 w-5 text-primary-500" /></div>
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{t('Look and feel')}</h1>
          <p className="text-sm text-gray-500">{t("Your website's theme, colours and fonts. Prices and facts always come from your records.")}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="bg-white border border-gray-200 rounded-lg p-4">
            <h2 className="font-medium text-gray-900 mb-3">{t('Theme', undefined, 'website')}</h2>
            <div className="grid gap-3 md:grid-cols-3">
              {look.choices.archetypes.map(a => (
                <button key={a.key} type="button" disabled={!canManage} onClick={() => setArchetype(a.key)}
                  className={`text-left rounded-lg border p-3 transition ${archetype === a.key ? 'border-primary-500 ring-2 ring-primary-500/20' : 'border-gray-200 hover:border-gray-300'}`}>
                  <span className="flex items-center justify-between font-medium text-gray-900">{t(THEME_TEXT[a.key]?.label ?? a.key)}{archetype === a.key && <Check className="h-4 w-4 text-primary-500" />}</span>
                  <span className="mt-1 block text-xs text-gray-500">{THEME_TEXT[a.key] && t(THEME_TEXT[a.key].text)}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="bg-white border border-gray-200 rounded-lg p-4">
            <h2 className="font-medium text-gray-900 mb-3">{t('Colours')}</h2>
            <div className="grid gap-2 grid-cols-2 md:grid-cols-4">
              {look.choices.palettes.map(p => (
                <button key={p.key} type="button" disabled={!canManage} onClick={() => setPalette(p.palette)}
                  className={`rounded-lg border p-2 text-left ${preset === p.key ? 'border-primary-500 ring-2 ring-primary-500/20' : 'border-gray-200 hover:border-gray-300'}`}>
                  <span className="flex h-8 overflow-hidden rounded">
                    <span className="flex-[3]" style={{ background: p.palette.primary }} />
                    <span className="flex-1" style={{ background: p.palette.accent }} />
                  </span>
                  <span className="mt-1 block text-xs text-gray-700">{t(p.label)}</span>
                </button>
              ))}
            </div>
            <p className="mt-4 text-xs text-gray-500">{preset === 'custom' ? t('Or your own colours (in use):') : t('Or your own colours:')}</p>
            <div className="mt-2 grid gap-3 grid-cols-2 md:grid-cols-4">
              {(Object.keys(COLOUR_LABEL) as Array<keyof Palette>).map(k => (
                <label key={k} className="text-xs text-gray-600">
                  {t(COLOUR_LABEL[k])}
                  <span className="mt-1 flex items-center gap-2">
                    <input type="color" value={HEX.test(palette[k]) ? palette[k] : '#000000'} disabled={!canManage}
                      onChange={e => setPalette({ ...palette, [k]: e.target.value })} className="h-9 w-9 rounded border border-gray-300" />
                    <input value={palette[k]} disabled={!canManage} onChange={e => setPalette({ ...palette, [k]: e.target.value.trim() })}
                      className="w-24 text-sm border border-gray-300 rounded px-2 py-1 font-mono" aria-label={t('{colour} as #RRGGBB', { colour: t(COLOUR_LABEL[k]) })} />
                  </span>
                </label>
              ))}
            </div>
            {issues.length > 0 && (
              <div className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md p-3">
                {issues.map(i => <p key={i} className="flex items-start gap-1"><AlertTriangle className="h-4 w-4 mt-0.5 flex-none" />{i}</p>)}
              </div>
            )}
          </section>

          <section className="bg-white border border-gray-200 rounded-lg p-4">
            <h2 className="font-medium text-gray-900 mb-3">{t('Fonts')}</h2>
            <select value={fontPair} disabled={!canManage} onChange={e => setFontPair(e.target.value)} className="text-sm border border-gray-300 rounded-md px-3 py-2">
              {look.choices.fontPairs.map(f => <option key={f.key} value={f.key}>{t(f.label)}</option>)}
            </select>
          </section>

          <section className="bg-white border border-gray-200 rounded-lg p-4">
            <h2 className="font-medium text-gray-900 mb-1">{t('Your main website')}</h2>
            <p className="text-xs text-gray-500 mb-2">{t('If your tours live apart from your main website (for example on tours.youragency.com), the header links back to it. Leave empty if not.')}</p>
            <input value={website} disabled={!canManage} onChange={e => setWebsite(e.target.value)} placeholder="https://www.youragency.com"
              className="w-full max-w-md text-sm border border-gray-300 rounded-md px-3 py-2" />
          </section>

          <section className="bg-white border border-gray-200 rounded-lg p-4">
            <h2 className="font-medium text-gray-900 mb-1">{t('Footer — who visitors are dealing with')}</h2>
            <p className="text-xs text-gray-500 mb-3">{t("Every page's footer shows these. The website cannot go public until all six are filled in.")}</p>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="text-xs text-gray-600">{t('Registered company name')}
                <input value={legal.entity} disabled={!canManage} onChange={e => setLegal({ ...legal, entity: e.target.value })} placeholder="Nile & Co Travel S.A.E."
                  className="mt-1 w-full text-sm border border-gray-300 rounded-md px-3 py-2" />
              </label>
              <label className="text-xs text-gray-600">{t('Booking terms (link)')}
                <input value={legal.termsUrl} disabled={!canManage} onChange={e => setLegal({ ...legal, termsUrl: e.target.value })} placeholder="https://…"
                  className="mt-1 w-full text-sm border border-gray-300 rounded-md px-3 py-2" />
              </label>
              <label className="text-xs text-gray-600">{t('Privacy notice (link)')}
                <input value={legal.privacyUrl} disabled={!canManage} onChange={e => setLegal({ ...legal, privacyUrl: e.target.value })} placeholder="https://…"
                  className="mt-1 w-full text-sm border border-gray-300 rounded-md px-3 py-2" />
              </label>
            </div>
            <ul className="mt-3 grid gap-1 text-sm md:grid-cols-3">
              {([[t('ETAA licence number'), look.footer.licenseNumber], [t('Address'), look.footer.address], ['WhatsApp', look.footer.whatsapp]] as const).map(([label, v]) => (
                <li key={label} className={`flex items-start gap-1 ${v ? 'text-gray-700' : 'text-amber-700'}`}>
                  {v ? <Check className="h-4 w-4 mt-0.5 flex-none text-primary-500" /> : <AlertTriangle className="h-4 w-4 mt-0.5 flex-none" />}
                  <span>{label}: {v ?? <>{t('missing —')} <Link href="/settings/company" className="underline">{t('add it in company settings')}</Link></>}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-white border border-gray-200 rounded-lg p-4">
            <h2 className="font-medium text-gray-900 mb-1">{t('Home page')}</h2>
            <p className="text-xs text-gray-500 mb-3">{t('The big headline at the top of your home page. Leave a language empty to use “Private tours in ‘your city’ with Egyptologist guides”. The year you started shows as “Operating since” under it.')}</p>
            <div className="space-y-3">
              {look.languages.map(l => (
                <label key={l} className="block text-xs text-gray-600">{t('Headline')} · {languageNameIn(l, locale)}
                  <input value={headline[l] ?? ''} disabled={!canManage} maxLength={120} onChange={e => setHeadline({ ...headline, [l]: e.target.value })}
                    className="mt-1 w-full text-sm border border-gray-300 rounded-md px-3 py-2" />
                </label>
              ))}
              <label className="block text-xs text-gray-600">{t('Year you started operating')}
                <input value={foundedYear} disabled={!canManage} inputMode="numeric" maxLength={4} placeholder="2008" onChange={e => setFoundedYear(e.target.value.replace(/\D/g, ''))}
                  className="mt-1 w-32 text-sm border border-gray-300 rounded-md px-3 py-2" />
              </label>
            </div>
          </section>

          <section className="bg-white border border-gray-200 rounded-lg p-4">
            <h2 className="font-medium text-gray-900 mb-1">{t('About page')}</h2>
            <p className="text-xs text-gray-500 mb-3">{t('A headline in your own voice (“A Cairo team that has shown Egypt to travellers since 2008.”), then two or three sentences about who you are. Separate paragraphs with an empty line. Leave a language empty and its About page shows only your details.')}</p>
            <div className="space-y-3">
              {look.languages.map(l => (
                <label key={`h-${l}`} className="block text-xs text-gray-600">{t('Headline')} · {languageNameIn(l, locale)}
                  <input value={aboutHeadline[l] ?? ''} disabled={!canManage} maxLength={140} onChange={e => setAboutHeadline({ ...aboutHeadline, [l]: e.target.value })}
                    className="mt-1 w-full text-sm border border-gray-300 rounded-md px-3 py-2" />
                </label>
              ))}
              {look.languages.map(l => (
                <label key={l} className="block text-xs text-gray-600">{t('Your words')} · {languageNameIn(l, locale)}
                  <textarea value={about[l] ?? ''} disabled={!canManage} rows={5} maxLength={6000} onChange={e => setAbout({ ...about, [l]: e.target.value })}
                    className="mt-1 w-full text-sm border border-gray-300 rounded-md px-3 py-2" />
                </label>
              ))}
            </div>
            <TeamPhoto value={teamPhoto} onChange={setTeamPhoto} disabled={!canManage} />
            <PeopleEditor people={people} onChange={setPeople} disabled={!canManage} />
          </section>

          <section className="bg-white border border-gray-200 rounded-lg p-4">
            <h2 className="font-medium text-gray-900 mb-1">{t('Opening hours')}</h2>
            <p className="text-xs text-gray-500 mb-3">{t('When a person answers — shown on the Contact page, in Cairo time.')}</p>
            <HoursEditor hours={hours} onChange={setHours} disabled={!canManage} />
          </section>

          {canManage && (
            <button type="button" onClick={save} disabled={saving || issues.length > 0}
              className="inline-flex items-center gap-1 text-sm px-4 py-2 rounded-md bg-primary-500 text-white disabled:opacity-40">
              <Check className="h-4 w-4" />{saving ? t('Saving…') : t('Save and update the website')}
            </button>
          )}
        </div>

        <aside className="lg:sticky lg:top-6 self-start">
          <p className="text-xs uppercase tracking-wide text-gray-400 mb-2">{t('Preview')}</p>
          <div className="rounded-xl overflow-hidden border border-gray-200 shadow-sm" style={{ background: HEX.test(palette.surface) ? palette.surface : '#fff', color: HEX.test(palette.ink) ? palette.ink : '#000' }}>
            <div className="p-5" style={{ background: HEX.test(palette.primary) ? palette.primary : '#000', color: HEX.test(palette.primary) ? readableOn(palette.primary) : '#fff' }}>
              <p className="text-xs uppercase tracking-[0.16em] opacity-80">{THEME_TEXT[archetype] && t(THEME_TEXT[archetype].label)}</p>
              <p className="mt-2 text-2xl font-extrabold leading-none uppercase" style={{ fontFamily: `'${font?.display}', system-ui, sans-serif` }}>{t('Egypt, your way')}</p>
              <span className="mt-4 inline-block rounded-full px-4 py-2 text-xs font-semibold"
                style={{ background: HEX.test(palette.accent) ? palette.accent : '#ccc', color: HEX.test(palette.accent) ? readableOn(palette.accent) : '#000' }}>{t('Journeys →')}</span>
            </div>
            <div className="p-5 space-y-2" style={{ fontFamily: `'${font?.text}', system-ui, sans-serif` }}>
              <p className="font-semibold" style={{ fontFamily: `'${font?.display}', system-ui, sans-serif` }}>{t('Classic Nile cruise')}</p>
              <p className="text-sm opacity-80">{t('4 days · 3 nights · Luxor, Aswan')}</p>
              <p className="text-sm"><SentenceWith text={t('From {price} per person')} parts={{ price: <strong style={{ color: HEX.test(palette.primary) ? palette.primary : undefined }}>{samplePrice(locale)}</strong> }} /></p>
              <span className="inline-block rounded-full px-3 py-1.5 text-xs font-semibold"
                style={{ background: HEX.test(palette.primary) ? palette.primary : '#000', color: HEX.test(palette.primary) ? readableOn(palette.primary) : '#fff' }}>{t('Send us an enquiry')}</span>
            </div>
          </div>
          <p className="mt-2 text-xs text-gray-500">{font && t(font.label)}{t('.')} {t('The website itself loads these fonts; this preview uses them where your computer has them.')}</p>
        </aside>
      </div>
    </div>
  )
}
