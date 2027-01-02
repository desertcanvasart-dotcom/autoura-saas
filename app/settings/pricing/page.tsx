'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { useRole } from '@/hooks/useRole'
import { useTenant } from '@/app/contexts/TenantContext'
import { useVocabulary } from '@/hooks/useVocabulary'
import { getCurrencySymbol } from '@/lib/currency'
import { DEFAULT_MARGIN_PERCENT } from '@/lib/ai/parsing-utils'
import { SettingsCard, SettingsRow, Segmented, NumberStepper, Note, SaveBar, useUnsavedGuard } from '@/components/settings/SettingsUI'
import { MarkupTypeInputs } from '@/components/pricing/MarkupByType'
import { ChildRulesInputs } from '@/components/pricing/ChildRules'
import { sameChildRules, type ChildRules } from '@/lib/pricing/child-price'
import { MARKUP_MAX, sameMarkupByType, type MarkupByType } from '@/lib/pricing/markup'
import { sellingPrice, marginFromMarkup, markupForMargin, pct, SEASON_FORMULA } from '@/lib/pricing/markup-wording'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { msg } from '@/lib/i18n/core'

// Settings › Pricing defaults: the company's cost mode, service tier and
// markup for every new quote and itinerary (migration 456), and whether the
// public price leaves flights out (migration 502). The layout gives
// the page its title and description; one sticky bar saves.

interface Defaults {
  default_cost_mode: 'auto' | 'manual'
  default_tier: string | null
  default_margin_percent: number | null
  markup_by_type: MarkupByType | null
  /** Null = the usual rules (DEFAULT_CHILD_RULES). */
  child_rules: ChildRules | null
  public_rate_excludes_flights: boolean
}

const FIELDS = ['default_cost_mode', 'default_tier', 'default_margin_percent', 'markup_by_type', 'child_rules', 'public_rate_excludes_flights'] as const

const changed = (a: Defaults, b: Defaults, k: (typeof FIELDS)[number]) =>
  k === 'markup_by_type' ? !sameMarkupByType(a[k], b[k])
    : k === 'child_rules' ? !sameChildRules(a[k], b[k])
      : a[k] !== b[k]

export default function PricingDefaultsPage() {
  const { t, language, locale, money } = useI18n()
  const { isAdmin } = useRole()
  const { tenant, refetchTenant } = useTenant()
  const { items: tiers } = useVocabulary('tier')
  const [saved, setSaved] = useState<Defaults | null>(null)
  const [draft, setDraft] = useState<Defaults | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/settings/pricing')
      .then(r => r.json())
      .then(j => {
        if (!j?.success) throw new Error(j?.error || msg('Could not load the pricing defaults'))
        setSaved(j.data)
        setDraft(j.data)
      })
      .catch(e => setLoadError(e instanceof Error ? e.message : msg('Could not load the pricing defaults')))
  }, [])

  const changes = useMemo(() => {
    if (!saved || !draft) return 0
    return FIELDS.filter(k => changed(saved, draft, k)).length
  }, [saved, draft])
  useUnsavedGuard(changes > 0)

  if (loadError) return <div className="px-4 sm:px-6 lg:px-8 py-6 text-sm text-red-600">{t(loadError)}</div>
  if (!draft) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-10">
        <Loader2 className="w-6 h-6 text-primary-600 animate-spin" />
      </div>
    )
  }

  const readOnly = !isAdmin
  const currency = tenant?.default_currency || 'EUR'
  const sym = getCurrencySymbol(currency)
  const share = (n: number) => language === 'en' ? pct(n) : n.toLocaleString(locale, { maximumFractionDigits: 1 })
  // NULL = the company has not chosen: the Quote Builder starts at the constant.
  const markup = draft.default_margin_percent ?? DEFAULT_MARGIN_PERCENT
  const forMargin = markupForMargin(markup)
  const set = (patch: Partial<Defaults>) => setDraft(d => (d ? { ...d, ...patch } : d))

  const save = async () => {
    if (!saved) return
    setSaving(true)
    setSaveError(null)
    try {
      const body: Partial<Defaults> = {}
      for (const k of FIELDS) {
        if (changed(saved, draft, k)) Object.assign(body, { [k]: draft[k] })
      }
      const res = await fetch('/api/settings/pricing', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok || !j.success) throw new Error(t(j.error || 'Could not save'))
      setSaved(j.data)
      setDraft(j.data)
      void refetchTenant()
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : t('Could not save'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
      {readOnly && (
        <p className="mb-4 text-sm text-gray-600">{t('You can see these defaults; only an admin can change them.')}</p>
      )}

      <SettingsCard>
        <SettingsRow label={t('Cost calculation')} description={t('Auto-calculate takes costs from your rates. Manual lets staff type each cost.')}>
          <Segmented
            label={t('Cost calculation')}
            disabled={readOnly}
            value={draft.default_cost_mode}
            onChange={v => set({ default_cost_mode: v })}
            options={[{ value: 'auto', label: t('Auto-calculate') }, { value: 'manual', label: t('Manual entry') }]}
          />
        </SettingsRow>

        <SettingsRow label={t('Default service tier')} description={t('Copilot picks suppliers that match this tier for new itineraries.')}>
          {tiers.length === 0 ? (
            <p className="text-sm text-gray-500">
              {t('Your vocabulary has no service tiers yet.')} <Link href="/settings/vocabulary" className="text-primary-700 underline">{t('Add them in Vocabulary')}</Link>{t('.')}
            </p>
          ) : (
            <Segmented
              label={t('Default service tier')}
              disabled={readOnly}
              value={draft.default_tier}
              onChange={v => set({ default_tier: v })}
              options={tiers.map(tier => ({ value: tier.key, label: t(tier.label) }))}
            />
          )}
        </SettingsRow>

        <SettingsRow label={t('Markup on supplier cost')} description={t('Added to the total supplier cost to make the selling price.')}>
          <NumberStepper
            label={t('Markup on supplier cost')}
            disabled={readOnly}
            value={markup}
            max={MARKUP_MAX}
            onChange={v => set({ default_margin_percent: v })}
          />
          <Note>
            <p>
              <SentenceWith
                text={t('{example} supplier cost {cost} → selling price {price}')}
                parts={{
                  example: <strong>{t('Example:')}</strong>,
                  cost: language === 'en' ? `${sym}100` : money(100, currency),
                  price: <strong>{language === 'en' ? `${sym}${sellingPrice(100, markup).toFixed(2)}` : money(sellingPrice(100, markup), currency)}</strong>,
                }}
              />
            </p>
            <p className="mt-1">
              {t('That is a {percent}% profit margin on the selling price.', { percent: share(marginFromMarkup(markup)) })}
              {forMargin !== null && <> {t('For a {margin}% margin you would need a {markup}% markup.', { margin: share(markup), markup: share(forMargin) })}</>}
            </p>
            {draft.default_margin_percent === null && (
              <p className="mt-1 text-gray-500">{t('Not set yet: new quotes start at {percent}%.', { percent: share(DEFAULT_MARGIN_PERCENT) })}</p>
            )}
          </Note>
        </SettingsRow>

        <SettingsRow label={t('Markup by type of service')} description={t('Optional. Leave a box empty to use the markup above.')}>
          <MarkupTypeInputs
            disabled={readOnly}
            value={draft.markup_by_type}
            general={markup}
            onChange={v => set({ markup_by_type: v })}
          />
          <Note>
            {t('New quotes to your own customers start with these, and each quote can change them. A partner with an agreed margin pays that margin on everything. Saved trips and quotes keep the markup they were made with. “Everything else” covers tips, airport services and extras, for example.')}
          </Note>
        </SettingsRow>

        <SettingsRow label={t('Children')} description={t('What a child pays, as a share of the adult price, by age on the first day of the trip.')}>
          <ChildRulesInputs disabled={readOnly} value={draft.child_rules} onChange={v => set({ child_rules: v })} />
          <Note>
            {t('Used in new quotes to your own customers; each child’s price can still be typed over in a quote. The car, the guide and other shared costs are split equally between everyone. With one adult, the oldest child pays the adult price for the room. Saved trips with children keep the rules they were priced with, and partner quotes use the adult price.')}
          </Note>
        </SettingsRow>

        <SettingsRow label={t('Flights in the public price')} description={t('The price your website shows for each tour (Publish). Quotes and itineraries always price what you sell.')}>
          <Segmented
            label={t('Flights in the public price')}
            disabled={readOnly}
            value={draft.public_rate_excludes_flights ? 'excluded' : 'included'}
            onChange={v => set({ public_rate_excludes_flights: v === 'excluded' })}
            options={[{ value: 'included', label: t('Included') }, { value: 'excluded', label: t('Not included') }]}
          />
          <Note>
            {t('Not included: a tour that flies keeps its flight in the programme, so it is still booked, but the public price leaves the fare out. Airport assistance at both ends, transfers and the guide stay in the price. Approved public prices do not change by themselves: Publish shows each tour’s new price for you to approve.')}
          </Note>
        </SettingsRow>

        <SettingsRow label={t('Seasonal premiums')} description={t('Peak dates and their premium live in Seasonal premiums.')}>
          <Note>
            {t('Applied after markup: {formula}. Where peak dates overlap, the highest premium applies — premiums do not add up.', { formula: t(SEASON_FORMULA) })}
          </Note>
          <Link href="/settings/seasons" className="inline-block mt-3 text-sm font-medium text-primary-800 underline">
            {t('Manage seasonal premiums →')}
          </Link>
        </SettingsRow>
      </SettingsCard>

      <div className="mt-6">
        <SettingsCard>
          <SettingsRow label={t('Currency and exchange rates')} description={t('Default quote currency, conversion buffer and rate overrides.')}>
            <div className="min-[720px]:text-right">
              <Link href="/settings/currencies" className="inline-flex items-center h-10 px-4 rounded-lg border border-gray-200 text-sm font-medium text-gray-800 hover:bg-gray-50">
                {t('Open currencies')}
              </Link>
            </div>
          </SettingsRow>
        </SettingsCard>
      </div>

      {!readOnly && (
        <SaveBar
          changes={changes}
          saving={saving}
          error={saveError}
          onDiscard={() => { setDraft(saved); setSaveError(null) }}
          onSave={save}
        />
      )}
    </div>
  )
}
