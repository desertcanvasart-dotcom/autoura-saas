'use client'

import { useState, useEffect } from 'react'
import type { GridConfig, GridTotals, ClientType, PassportType } from '../types'
import { VocabSelect } from '@/components/vocabulary'
import { shownMarkup } from '../lib/calculator'
import { MAX_TRAVELLERS, removeChild, setTravellers } from '../lib/children'
import { CHILD_AGE_MAX, cleanChildAges } from '@/lib/pricing/child-price'
import { X } from 'lucide-react'
import { useGridWords } from '@/app/pricing-grid/useGridWords'
import { useRole } from '@/hooks/useRole'

interface GridHeaderProps {
  config: GridConfig
  /** `removedChild`: the place of the child just removed, so what was typed for the others stays theirs. */
  onChange: (config: GridConfig, removedChild?: number) => void
  totals?: GridTotals
  /** The languages the agency has guides in, for the trip's guide language. */
  guideLanguages?: string[]
  /** The company's own starting values; null until they are read. */
  companyDefaults?: CompanyDefaults | null
}

interface B2BPartner {
  id: string
  company_name: string
  partner_code: string
  default_margin_percent: number | null
}

import { SUPPORTED_CURRENCIES } from '@/lib/currency'
import { useTenant } from '@/app/contexts/TenantContext'
import { startingMargin, startingMarkupByType, type CompanyDefaults } from '../lib/starting-config'
import { MarkupControl } from '@/components/pricing/MarkupByType'

export default function GridHeader({ config, onChange, totals, guideLanguages = [], companyDefaults = null }: GridHeaderProps) {
  const { t, tn, childOf } = useGridWords()
  // Only the currencies the company has in use (Settings › Currencies &
  // rates), plus whatever this quote already shows.
  const { tenant } = useTenant()
  const inUse = tenant?.currencies_in_use
  const CURRENCIES = SUPPORTED_CURRENCIES.filter(c => !inUse || inUse.includes(c) || c === config.currency)
  const [partners, setPartners] = useState<B2BPartner[]>([])
  // B2B pricing is managers' and admins' (the B2B APIs refuse anyone else).
  const { isAdmin, isManager } = useRole()
  const canB2b = isAdmin || isManager
  const update = (partial: Partial<GridConfig>) => onChange({ ...config, ...partial })
  const ages = cleanChildAges(config.childAges, config.pax)

  // Fetch B2B partners when switching to B2B
  useEffect(() => {
    if (config.clientType === 'b2b' && partners.length === 0) {
      fetch('/api/b2b/partners')
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) setPartners(data.data)
          else if (Array.isArray(data)) setPartners(data)
        })
        .catch(err => console.error('Failed to fetch partners:', err))
    }
  }, [config.clientType, partners.length])

  const toggleClientType = () => {
    const newType: ClientType = config.clientType === 'b2b' ? 'b2c' : 'b2b'
    update({
      clientType: newType,
      marginPercent: startingMargin(newType, companyDefaults),
      markupByType: startingMarkupByType(newType, companyDefaults),
      partnerId: null,
      partnerName: '',
    })
  }

  const togglePassport = () => {
    update({ passport: config.passport === 'eu' ? 'non_eu' : 'eu', passportByHand: true, passportAssumed: false })
  }

  const toggleGuide = () => {
    update({ withGuide: !config.withGuide })
  }

  const selectPartner = (partnerId: string) => {
    const partner = partners.find(p => p.id === partnerId)
    if (partner) {
      update({
        partnerId: partner.id,
        partnerName: partner.company_name,
        // None agreed with them: the company's own markup, as the server does.
        marginPercent: Math.min(partner.default_margin_percent ?? startingMargin('b2c', companyDefaults), 100),
        // An agreed margin is for everything.
        markupByType: partner.default_margin_percent == null ? startingMarkupByType('b2c', companyDefaults) : null,
      })
    } else {
      update({ partnerId: null, partnerName: '' })
    }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl">
      {/* Row 1: Trip Parameters + Pricing Mode */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3">

        {/* ===== TRIP PARAMETERS GROUP ===== */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Travellers: the children are part of config.pax (lib/children) */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="grid-adults" className="text-sm text-gray-500">{t('Adults')}</label>
            <input
              id="grid-adults"
              type="number"
              min={1}
              max={MAX_TRAVELLERS}
              value={config.pax - ages.length}
              onChange={(e) => update(setTravellers(config, { adults: parseInt(e.target.value) || 1 }))}
              style={{ width: '4rem', padding: '0.25rem 0.5rem' }}
              className="!w-16 h-8 !p-1 text-sm border !border-gray-300 rounded-lg text-center font-medium !text-gray-900 bg-white focus:ring-2 focus:ring-blue-200 focus:border-blue-300"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <label htmlFor="grid-children" className="text-sm text-gray-500">{t('Children')}</label>
            <select
              id="grid-children"
              value={ages.length}
              onChange={(e) => update(setTravellers(config, { children: Number(e.target.value) }))}
              className="h-8 !py-0 px-1.5 text-sm font-medium text-gray-900 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-200"
            >
              {Array.from({ length: Math.max(10, ages.length) + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
            </select>
            {ages.map((age, i) => (
              <span key={i} className={`inline-flex items-center h-8 rounded-lg border bg-white ${age === null ? 'border-amber-400' : 'border-gray-300'}`}>
                <select
                  aria-label={t('Age of child {n}', { n: i + 1 })}
                  title={t('Age on the first day of the trip')}
                  value={age ?? ''}
                  onChange={(e) => update({ childAges: ages.map((a, j) => (j === i ? (e.target.value === '' ? null : Number(e.target.value)) : a)) })}
                  className={`h-full !py-0 pl-1.5 text-sm bg-transparent border-0 rounded-lg focus:ring-2 focus:ring-blue-200 ${age === null ? 'text-amber-700' : 'text-gray-900'}`}
                >
                  <option value="">{t('Age?')}</option>
                  {Array.from({ length: CHILD_AGE_MAX + 1 }, (_, n) => <option key={n} value={n}>{n === 0 ? t('Under 1') : tn(n, { one: 'Age {count}', other: 'Age {count}' })}</option>)}
                </select>
                <button type="button" aria-label={t('Remove {name}', { name: childOf(ages, i) })} title={t('Remove this child')}
                  onClick={() => onChange({ ...config, ...removeChild(config, i) }, i)}
                  className="h-full px-1.5 text-gray-400 hover:text-red-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>

          {/* Start Date */}
          <div className="flex items-center gap-1.5">
            <label className="text-sm text-gray-500">{t('Start')}</label>
            <input
              type="date"
              value={config.startDate}
              onChange={(e) => update({ startDate: e.target.value })}
              className="px-2 h-8 text-sm border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-blue-200 transition-all"
            />
          </div>

          {/* Passport Toggle */}
          <button
            type="button"
            onClick={togglePassport}
            className={`px-2.5 py-1 text-sm font-medium rounded-lg border transition-all whitespace-nowrap ${
              config.passport === 'eu'
                ? 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            {config.passport === 'eu' ? t('EU') : t('Non-EU')}
          </button>
          {config.passportAssumed && (
            <span className="text-xs text-amber-800" title={config.passport === 'eu'
              ? t('Nationality not known: priced at the higher, EU rates. Ask before sending.')
              : t('Nationality not known: priced at the higher, non-EU rates. Ask before sending.')}>{t('Nationality not known: higher price used')}</span>
          )}

          {/* Tier */}
          <VocabSelect kind="tier" value={config.tier} onChange={tier => update({ tier })} placeholder={null}
            className="px-2 py-1 text-sm border border-gray-200 rounded-lg font-medium bg-white focus:ring-2 focus:ring-blue-200 transition-all" />
        </div>

        {/* ===== PRICING MODE GROUP ===== */}
        <div className="flex flex-wrap items-center gap-3">
          {/* B2B / B2C Toggle */}
          <button
            type="button"
            onClick={toggleClientType}
            disabled={!canB2b && config.clientType === 'b2c'}
            title={!canB2b && config.clientType === 'b2c' ? t('B2B quotes are made by managers and admins') : undefined}
            className={`px-2.5 py-1 text-sm font-medium rounded-lg border transition-all whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-70 ${
              config.clientType === 'b2b'
                ? 'bg-primary-50 border-primary-200 text-primary-700 hover:bg-primary-100'
                : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            {config.clientType.toUpperCase()}
          </button>

          {/* B2B Partner Selector */}
          {config.clientType === 'b2b' && (
            <select
              value={config.partnerId || ''}
              onChange={(e) => selectPartner(e.target.value)}
              className="px-2 py-1 text-sm border border-primary-200 rounded-lg font-medium bg-primary-50 text-primary-700 focus:bg-white focus:ring-2 focus:ring-primary-200 transition-all max-w-[180px]"
            >
              <option value="">{t('Select Partner...')}</option>
              {partners.map(p => (
                <option key={p.id} value={p.id}>{p.company_name}</option>
              ))}
            </select>
          )}

          {/* Guide Toggle */}
          <button
            type="button"
            onClick={toggleGuide}
            className={`px-2.5 py-1 text-sm font-medium rounded-lg border transition-all whitespace-nowrap ${
              config.withGuide
                ? 'bg-primary-50 border-primary-200 text-primary-700 hover:bg-primary-100'
                : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
            }`}
          >
            {config.withGuide ? t('Guide') : t('No Guide')}
          </button>

          {/* Spot / Throughout (B-item 3): one guide travels the whole trip
              — bed from each night's property guide rate, meals when the
              party is small, a seat on every flight pick; never counted
              when a vehicle is chosen. Pure grid math; nothing fetched. */}
          <button
            type="button"
            onClick={() => update({ guideMode: config.guideMode === 'throughout' ? 'spot' : 'throughout' })}
            title={t('Throughout: one guide travels day 1 to the end — bed, meals (small parties), flight seats')}
            className={`px-2.5 py-1 text-sm font-medium rounded-lg border transition-all whitespace-nowrap ${
              config.guideMode === 'throughout'
                ? 'bg-primary-50 border-primary-200 text-primary-700 hover:bg-primary-100'
                : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
            }`}
          >
            {config.guideMode === 'throughout' ? t('Throughout +1') : t('Spot')}
          </button>

          {/* One guide language for the whole trip (lib/guide-language.ts):
              changing it moves every day's guide to that language. Shown
              whenever the trip has a guide — with no language on any guide
              rate it says so, rather than hiding (operator, 2026-10-10). */}
          {config.withGuide && (
            <select
              value={guideLanguages.length > 0 ? (config.guideLanguage ?? '') : ''}
              onChange={(e) => update({ guideLanguage: e.target.value })}
              disabled={guideLanguages.length === 0}
              aria-label={t('Guide language')}
              title={guideLanguages.length > 0
                ? t("The guide language for the whole trip: every day's guide is picked in it")
                : t('No guide rate has a language yet: set one on your guide rates (Rates → Guides)')}
              className="px-2 py-1 text-sm border border-gray-200 rounded-lg bg-white focus:ring-1 focus:ring-blue-200 disabled:text-gray-400 disabled:bg-gray-50"
            >
              <option value="">{guideLanguages.length > 0 ? t('Guide language…') : t('No guide languages')}</option>
              {guideLanguages.map(l => <option key={l} value={l}>{t(l)}</option>)}
            </select>
          )}

          {/* Currency */}
          <select
            value={config.currency}
            onChange={(e) => update({ currency: e.target.value })}
            className="px-2 py-1 text-sm border border-gray-200 rounded-lg bg-white transition-all"
          >
            {CURRENCIES.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          {/* Markup % — separate visible input with label */}
          <div className="flex items-center gap-1.5">
            <label className="text-sm text-gray-500 whitespace-nowrap">{t('Markup %')}</label>
            <MarkupControl
              general={config.marginPercent}
              byType={config.markupByType}
              overall={totals && totals.totalCost > 0 ? shownMarkup(totals, config) : null}
              onChange={next => update({ marginPercent: next.general ?? 0, markupByType: next.byType })}
              inputStyle={{ width: '4rem', padding: '0.25rem 0.5rem' }}
              inputClassName="!w-16 h-8 !p-1 text-sm border !border-gray-300 rounded-lg text-center font-medium !text-gray-900 bg-white focus:ring-2 focus:ring-blue-200"
            />
          </div>
        </div>
      </div>

    </div>
  )
}
