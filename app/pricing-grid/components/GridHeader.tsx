'use client'

import { unknownNationalityNote } from '@/lib/passport-basis'
import { useState, useEffect } from 'react'
import type { GridConfig, GridTotals, ClientType, PassportType } from '../types'
import { VocabSelect } from '@/components/vocabulary'
import { convertAmount, shownMarkup } from '../lib/calculator'
import { childName, gridPriceRows, MAX_TRAVELLERS, removeChild, setTravellers } from '../lib/children'
import { CHILD_AGE_MAX, cleanChildAges } from '@/lib/pricing/child-price'
import { X } from 'lucide-react'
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

import { SUPPORTED_CURRENCIES, getCurrencySymbol } from '@/lib/currency'
import { useTenant } from '@/app/contexts/TenantContext'
import { startingMargin, startingMarkupByType, type CompanyDefaults } from '../lib/starting-config'
import { MarkupControl } from '@/components/pricing/MarkupByType'

export default function GridHeader({ config, onChange, totals, guideLanguages = [], companyDefaults = null }: GridHeaderProps) {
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
  const sym = getCurrencySymbol(config.currency)
  const ages = cleanChildAges(config.childAges, config.pax)
  const priceRows = totals ? gridPriceRows(totals, config) : null
  const fmt = (n: number) => n.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const cv = (n: number) => convertAmount(n, config.exchangeRate)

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
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm mb-4">
      {/* Row 1: Trip Parameters + Pricing Mode */}
      <div className="px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-3">

        {/* ===== TRIP PARAMETERS GROUP ===== */}
        <div className="flex flex-wrap items-center gap-3 border border-gray-100 rounded-lg px-3 py-1.5 bg-gray-50/50">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Trip</span>

          <div className="w-px h-5 bg-gray-200" />

          {/* Travellers: the children are part of config.pax (lib/children) */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="grid-adults" className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Adults</label>
            <input
              id="grid-adults"
              type="number"
              min={1}
              max={MAX_TRAVELLERS}
              value={config.pax - ages.length}
              onChange={(e) => update(setTravellers(config, { adults: parseInt(e.target.value) || 1 }))}
              style={{ width: '4rem', padding: '0.25rem 0.5rem' }}
              className="!w-16 h-8 !p-1 text-sm border !border-gray-300 rounded-lg text-center font-bold !text-gray-900 bg-white focus:ring-2 focus:ring-blue-200 focus:border-blue-300"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <label htmlFor="grid-children" className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Children</label>
            <select
              id="grid-children"
              value={ages.length}
              onChange={(e) => update(setTravellers(config, { children: Number(e.target.value) }))}
              className="h-8 !py-0 px-1.5 text-sm font-bold text-gray-900 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-200"
            >
              {Array.from({ length: Math.max(10, ages.length) + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
            </select>
            {ages.map((age, i) => (
              <span key={i} className={`inline-flex items-center h-8 rounded-lg border bg-white ${age === null ? 'border-amber-400' : 'border-gray-300'}`}>
                <select
                  aria-label={`Age of child ${i + 1}`}
                  title="Age on the first day of the trip"
                  value={age ?? ''}
                  onChange={(e) => update({ childAges: ages.map((a, j) => (j === i ? (e.target.value === '' ? null : Number(e.target.value)) : a)) })}
                  className={`h-full !py-0 pl-1.5 text-sm bg-transparent border-0 rounded-lg focus:ring-2 focus:ring-blue-200 ${age === null ? 'text-amber-700' : 'text-gray-900'}`}
                >
                  <option value="">Age?</option>
                  {Array.from({ length: CHILD_AGE_MAX + 1 }, (_, n) => <option key={n} value={n}>{n === 0 ? 'Under 1' : `Age ${n}`}</option>)}
                </select>
                <button type="button" aria-label={`Remove ${childName(ages, i)}`} title="Remove this child"
                  onClick={() => onChange({ ...config, ...removeChild(config, i) }, i)}
                  className="h-full px-1.5 text-gray-400 hover:text-red-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>

          {/* Start Date */}
          <div className="flex items-center gap-1.5">
            <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Start</label>
            <input
              type="date"
              value={config.startDate}
              onChange={(e) => update({ startDate: e.target.value })}
              className="px-2 h-8 text-sm border border-gray-300 rounded-lg text-gray-900 bg-white focus:ring-2 focus:ring-blue-200 transition-all"
            />
          </div>

          <div className="w-px h-5 bg-gray-200" />

          {/* Passport Toggle */}
          <button
            type="button"
            onClick={togglePassport}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all whitespace-nowrap ${
              config.passport === 'eu'
                ? 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
                : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
            }`}
          >
            {config.passport === 'eu' ? 'EU' : 'Non-EU'}
          </button>
          {config.passportAssumed && (
            <span className="text-xs text-amber-800" title={unknownNationalityNote(config.passport)}>Nationality not known: higher price used</span>
          )}

          {/* Tier */}
          <VocabSelect kind="tier" value={config.tier} onChange={tier => update({ tier })} placeholder={null}
            className="px-2 py-1 text-sm border border-gray-200 rounded-lg font-medium bg-white focus:ring-2 focus:ring-blue-200 transition-all" />
        </div>

        {/* ===== PRICING MODE GROUP ===== */}
        <div className="flex flex-wrap items-center gap-3 border border-gray-100 rounded-lg px-3 py-1.5 bg-gray-50/50">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Pricing</span>

          <div className="w-px h-5 bg-gray-200" />

          {/* B2B / B2C Toggle */}
          <button
            type="button"
            onClick={toggleClientType}
            disabled={!canB2b && config.clientType === 'b2c'}
            title={!canB2b && config.clientType === 'b2c' ? 'B2B quotes are made by managers and admins' : undefined}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-70 ${
              config.clientType === 'b2b'
                ? 'bg-primary-50 border-primary-200 text-primary-700 hover:bg-primary-100'
                : 'bg-green-50 border-green-200 text-green-700 hover:bg-green-100'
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
              <option value="">Select Partner...</option>
              {partners.map(p => (
                <option key={p.id} value={p.id}>{p.company_name}</option>
              ))}
            </select>
          )}

          {/* Guide Toggle */}
          <button
            type="button"
            onClick={toggleGuide}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all whitespace-nowrap ${
              config.withGuide
                ? 'bg-primary-50 border-primary-200 text-primary-700 hover:bg-primary-100'
                : 'bg-gray-100 border-gray-200 text-gray-400 hover:bg-gray-150'
            }`}
          >
            {config.withGuide ? 'Guide' : 'No Guide'}
          </button>

          {/* Spot / Throughout (B-item 3): one guide travels the whole trip
              — bed from each night's property guide rate, meals when the
              party is small, a seat on every flight pick, vehicles at pax+1
              on the sheet. Pure grid math; nothing fetched. */}
          <button
            type="button"
            onClick={() => update({ guideMode: config.guideMode === 'throughout' ? 'spot' : 'throughout' })}
            title="Throughout: one guide travels day 1 to the end — bed, meals (small parties), flight seats, +1 vehicle seat"
            className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all whitespace-nowrap ${
              config.guideMode === 'throughout'
                ? 'bg-primary-50 border-primary-200 text-primary-700 hover:bg-primary-100'
                : 'bg-gray-100 border-gray-200 text-gray-400 hover:bg-gray-150'
            }`}
          >
            {config.guideMode === 'throughout' ? 'Throughout +1' : 'Spot'}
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
              aria-label="Guide language"
              title={guideLanguages.length > 0
                ? "The guide language for the whole trip: every day's guide is picked in it"
                : 'No guide rate has a language yet: set one on your guide rates (Rates → Guides)'}
              className="px-2 py-1 text-xs border border-gray-200 rounded-lg bg-white focus:ring-1 focus:ring-blue-200 disabled:text-gray-400 disabled:bg-gray-50"
            >
              <option value="">{guideLanguages.length > 0 ? 'Guide language…' : 'No guide languages'}</option>
              {guideLanguages.map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          )}

          <div className="w-px h-5 bg-gray-200" />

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
            <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider whitespace-nowrap">Markup %</label>
            <MarkupControl
              general={config.marginPercent}
              byType={config.markupByType}
              overall={totals && totals.totalCost > 0 ? shownMarkup(totals, config) : null}
              onChange={next => update({ marginPercent: next.general ?? 0, markupByType: next.byType })}
              inputStyle={{ width: '4rem', padding: '0.25rem 0.5rem' }}
              inputClassName="!w-16 h-8 !p-1 text-sm border !border-gray-300 rounded-lg text-center font-bold !text-gray-900 bg-white focus:ring-2 focus:ring-blue-200"
            />
          </div>
        </div>
      </div>

      {/* Row 2: Live Pricing Summary (always visible when data exists) */}
      {totals && totals.totalCost > 0 ? (
        // Not on a phone, where five amounts do not fit: the bottom bar has them.
        <div className="hidden sm:block border-t border-green-200 bg-gradient-to-r from-green-50/60 to-white">
          <div className="flex items-center">
            {/* Live indicator */}
            <div className="px-3 py-2 flex items-center gap-1.5 border-r border-green-100">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-xs font-bold text-green-600 uppercase tracking-wider whitespace-nowrap">Live Quote</span>
            </div>
            <div className="flex-1 grid grid-cols-5 divide-x divide-green-100">
              <div className="px-3 py-2">
                <div className="text-xs text-gray-400 uppercase tracking-wider font-medium">{priceRows ? 'Cost/Adult' : 'Cost/PP'}</div>
                <div className="text-sm font-bold text-gray-700">{sym}{fmt(cv(totals.costPerPerson))}</div>
              </div>
              <div className="px-3 py-2">
                <div className="text-xs text-gray-400 uppercase tracking-wider font-medium">Total Cost</div>
                <div className="text-sm font-bold text-gray-700">{sym}{fmt(cv(totals.totalCost))}</div>
              </div>
              <div className="px-3 py-2">
                <div className="text-xs text-gray-400 uppercase tracking-wider font-medium">Markup ({shownMarkup(totals, config)}%)</div>
                <div className={`text-sm font-bold ${totals.marginAmount > 0 ? 'text-amber-600' : 'text-red-500'}`}>{sym}{fmt(cv(totals.marginAmount))}</div>
              </div>
              <div className="px-3 py-2 bg-green-50/50">
                <div className="text-xs text-green-600 uppercase tracking-wider font-medium">{priceRows ? 'Sell/Adult' : 'Sell/PP'}</div>
                <div className="text-sm font-extrabold text-green-700">{sym}{fmt(cv(totals.sellingPricePerPerson))}</div>
                {priceRows?.slice(1).map((r, i) => (
                  <div key={i} className="text-xs text-green-700">{r.label} {r.price === 0 ? 'free' : `${sym}${fmt(cv(r.price))}`}</div>
                ))}
              </div>
              <div className="px-3 py-2 bg-green-50/50">
                <div className="text-xs text-green-600 uppercase tracking-wider font-medium">Sell Total</div>
                <div className="text-sm font-extrabold text-green-700">{sym}{fmt(cv(totals.sellingPriceTotal))}</div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="border-t border-gray-100 px-4 py-2 bg-gray-50/50">
          <p className="text-xs text-gray-400 text-center">Pricing updates automatically as you add services</p>
        </div>
      )}
    </div>
  )
}
