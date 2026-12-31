'use client'

import { useConfirmDialog } from '@/components/ConfirmDialog'
import { Fragment, useState, useEffect, useMemo } from 'react'
import { todayLocal } from '@/lib/today'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Calculator, Download, Users, Calendar, Globe, Loader2, FileSpreadsheet, TrendingUp, AlertCircle, UserPlus, Save, X, CheckCircle2, Building2, User, Mail, Phone, FileText, XCircle, AlertTriangle } from 'lucide-react'
import { useTripWords } from '@/components/itineraries/useTripWords'
import { msg } from '@/lib/i18n/core'
import { useAuth } from '@/app/contexts/AuthContext'
import { useTenant } from '@/app/contexts/TenantContext'
import { sortByItineraryFlow } from '@/lib/pricing/breakdown-order'
import { DayBandRow, groupByDay } from '@/components/pricing/DayBand'
import { useVocabulary } from '@/components/vocabulary'
import { MarkupControl } from '@/components/pricing/MarkupByType'
import { sameMarkupByType, type MarkupByType } from '@/lib/pricing/markup'
import { readCompanyDefaults, startingMargin } from '@/app/pricing-grid/lib/starting-config'

// ============================================
// B2B TOUR PRICE CALCULATOR PAGE
// File: app/b2b/calculator/[id]/page.tsx
// 
// Updated: Added +0/+1 Tour Leader toggle
// Updated: Added Single Supplement display
// Updated: Added Save Quote functionality
// ============================================

/** How a line is counted, in words; English shows the engine's own. */
const MODES: Record<string, string> = {
  per_pax: msg('per_pax'), pp: msg('pp'), fixed: msg('fixed'), per_night: msg('per_night'), per_room: msg('per_room'), per_group: msg('per_group'), per_day: msg('per_day'),
}

interface PricingResult {
  variation_id: string
  variation_name: string
  template_name: string
  num_pax: number
  num_paying_pax?: number
  tour_leader_included?: boolean
  tour_leader_cost?: number
  travel_date: string
  season: string
  is_eur_passport: boolean
  services: Array<{
    service_id: string
    service_name: string
    service_category: string
    rate_type: string | null
    rate_source: string
    quantity_mode: string
    quantity: number
    unit_cost: number
    line_total: number
    pricing_note?: string
    day_number?: number | null
    /** No usable rate: listed in its day at 0, red, with the reason. */
    unpriced?: boolean
    /** Already paid for inside another line. */
    included?: boolean
    /** Why the line is unpriced or included. */
    issue?: string
    /** The price is used outside its dates. */
    expired?: { key: string; note: string }
    // Present on catalogue-extra lines (rate_source 'extras_catalogue').
    extra?: { unit: 'per_person' | 'per_booking'; pinned: boolean; sell_total: number | null; margin_total: number; cost_known: boolean }
  }>
  subtotal_cost: number
  // The programme's optional services, each carrying whether it is chosen and
  // what the CUSTOMER pays for it (operator price off-margin, or cost + margin).
  optional_services?: Array<{
    service_id: string
    service_name: string
    day_number?: number | null
    line_total: number
    is_selected?: boolean
    selling_price?: number
    price_basis?: 'operator_price' | 'cost_plus_margin'
  }>
  optional_total?: number
  total_cost: number
  margin_percent: number
  /** The percentages used, when types of service have a markup of their own. */
  markup_rules?: unknown
  margin_amount: number
  /** Your seasonal premium on the departure date (Settings → Seasonal Premiums). */
  season_name?: string | null
  season_percent?: number
  season_premium?: number
  selling_price: number
  price_per_person: number
  single_supplement?: number
  currency: string
  // Harness: completeness surfaced from the de-fabricated b2b pricing route.
  complete?: boolean
  holes?: { kind?: string; message: string }[]
  /** Notes that do not stop a price — e.g. a cruise whose sailing days do not
   *  match the travel date. Shown to the operator, never a blocker. */
  warnings?: string[]
}

interface RateSheetRow {
  pax: number
  total_cost: number
  margin_amount: number
  selling_price: number
  price_per_person: number
  single_supplement?: number
  /** No vehicle seats this many on some route. */
  on_request?: boolean
}

interface Partner {
  id: string
  company_name: string
  partner_code: string
  default_margin_percent: number | null
}

// A sellable catalogue extra (Rates → Extras). Chosen per quote and priced
// through the engine: cost + quote margin, or the operator's set price as-is.
interface CatalogueExtraOption {
  id: string
  name: string
  category: string | null
  supplier_cost: number | null
  selling_price: number | null
  unit: 'per_person' | 'per_booking'
  is_active: boolean
}

interface SavedQuote {
  id: string
  quote_number: string
  repricedTo: number | null
}

export default function TourPriceCalculator() {
  const { t, money: inWords, total, longDay, language: uiLanguage } = useTripWords()
  const params = useParams()
  const variationId = params?.id as string
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { tenant, loading: tenantLoading, isManager } = useTenant()

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<PricingResult | null>(null)
  const dialog = useConfirmDialog()
  // The quote the Quote Builder opened this calculator on, if any.
  const [linkedQuote, setLinkedQuote] = useState<string | null>(null)
  useEffect(() => { setLinkedQuote(new URLSearchParams(window.location.search).get('quote')) }, [])

  // The breakdown reads like the day runs — the same rule the engine sorts by
  // (lib/pricing/breakdown-order.ts), so extras folded in after pricing land in
  // their place too.
  const orderedServices = useMemo(
    () => sortByItineraryFlow(result?.services ?? [], s => ({
      id: s.service_id,
      category: s.service_category,
      dayNumber: s.day_number ?? null,
    })),
    [result]
  )
  const [rateSheet, setRateSheet] = useState<RateSheetRow[]>([])
  const [generatingSheet, setGeneratingSheet] = useState(false)

  // Form state
  const [numPax, setNumPax] = useState(2)
  const [travelDate, setTravelDate] = useState(todayLocal())
  // Not known here: the dearer, non-EU prices until staff say otherwise.
  const [isEurPassport, setIsEurPassport] = useState(false)
  // Starts at the company's own markup and types (Settings › Pricing defaults).
  // Null until they are read: none is sent, and the server uses the company's.
  const [markup, setMarkup] = useState<{ general: number | null; byType: MarkupByType | null }>({ general: null, byType: null })
  const [companyMarkup, setCompanyMarkup] = useState(markup)
  useEffect(() => {
    fetch('/api/settings/pricing').then(r => r.json()).then(j => {
      if (!j?.success || !j.data) return
      const company = readCompanyDefaults(j.data)
      const start = { general: startingMargin('b2c', company), byType: company.markupByType }
      setCompanyMarkup(start)
      // A markup typed, or a partner picked, in the meantime stays.
      setMarkup(prev => (prev.general === null && prev.byType === null ? start : prev))
    }).catch(() => undefined)
  }, [])
  const markupInputs = {
    ...(markup.general !== null ? { margin_percent: markup.general } : {}),
    ...(markup.byType ? { markup_by_type: markup.byType } : {}),
  }
  const pickPartnerMarkup = (previous: Partner | undefined, picked: Partner | undefined) => {
    // An agreed margin is for everything. Leaving a partner who had one goes
    // back to the company's; a markup typed since then stays.
    if (picked?.default_margin_percent != null) setMarkup({ general: Number(picked.default_margin_percent), byType: null })
    else if (previous?.default_margin_percent != null && !markup.byType && markup.general === Number(previous.default_margin_percent)) setMarkup(companyMarkup)
  }
  // The programme's optional services the customer is buying, chosen one by
  // one (lib/b2b/optional-selection). Ticking re-prices immediately.
  const [selectedOptionals, setSelectedOptionals] = useState<string[]>([])
  const [tourLeaderIncluded, setTourLeaderIncluded] = useState(false)
  // Guide grade + mode (B-item 1). Defaults = the historical behaviour.
  // '' = the agency's first guide grade (the default ask); else a grade key.
  const [guideGrade, setGuideGrade] = useState<string>('')
  const { items: guideGradeItems, labelFor: guideGradeLabel } = useVocabulary('guide_grade')
  const [guideMode, setGuideMode] = useState<'spot' | 'throughout'>('spot')
  // The buttons carry the agency's own words for the two modes (Settings → Vocabulary → Guide modes).
  const { labelFor: guideModeLabel } = useVocabulary('guide_mode')
  // The guide's language (sibling #459): the agency's own list, a language
  // with no rate shown but not choosable; preselects the first that has one.
  const [guideLanguages, setGuideLanguages] = useState<Array<{ key: string; label: string; hasRate: boolean }>>([])
  const [language, setLanguage] = useState<string>('')
  useEffect(() => {
    fetch('/api/rates/guides/languages').then(r => r.json()).then(j => {
      if (!j?.success) return
      const list = j.data as Array<{ key: string; label: string; hasRate: boolean }>
      setGuideLanguages(list)
      setLanguage(prev => prev || list.find(l => l.hasRate)?.key || list[0]?.key || '')
    }).catch(() => undefined)
  }, [])
  // Catalogue extras (Rates → Extras) offered on this quote.
  const [availableExtras, setAvailableExtras] = useState<CatalogueExtraOption[]>([])
  const [selectedExtraIds, setSelectedExtraIds] = useState<string[]>([])
  const rateCurrency = (tenant as { rates_currency?: string | null } | null)?.rates_currency || 'EUR'
  // Prices are in the run's currency (the tenant's rates currency); they
  // were all labelled in euros whatever the operator priced in.
  const rateFigure = (n: number) => uiLanguage === 'en' ? `${rateCurrency} ${n}` : inWords(n, rateCurrency)
  const money = (n: unknown) => inWords(n, result?.currency || rateCurrency)

  // Save Quote state
  const [showSaveModal, setShowSaveModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedQuote, setSavedQuote] = useState<SavedQuote | null>(null)
  const [partners, setPartners] = useState<Partner[]>([])
  const [quoteForm, setQuoteForm] = useState({
    partner_id: '',
    client_name: '',
    client_email: '',
    client_phone: '',
    client_nationality: '',
    notes: ''
  })

  // Authentication check
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login')
    }
  }, [user, authLoading, router])

  // Fetch partners on mount
  useEffect(() => {
    if (user && tenant) {
      fetchPartners()
      fetchExtras()
    }
  }, [user, tenant])

  const fetchPartners = async () => {
    try {
      const res = await fetch('/api/b2b/partners?active_only=true')
      const data = await res.json()
      if (data.success) {
        setPartners(data.data || [])
      }
    } catch (err) {
      console.error('Failed to fetch partners:', err)
    }
  }

  const fetchExtras = async () => {
    try {
      const res = await fetch('/api/extras-catalogue')
      const data = await res.json()
      if (data.success) {
        setAvailableExtras((data.data || []).filter((x: CatalogueExtraOption) => x.is_active))
      }
    } catch (err) {
      console.error('Failed to fetch extras:', err)
    }
  }

  const toggleExtra = (id: string) =>
    setSelectedExtraIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))

  // One picker for both kinds — they carry the same fields and price the same
  // way (cost + this quote's margin, or the operator's set price as-is).
  const renderPicker = (
    title: string,
    items: CatalogueExtraOption[],
    selected: string[],
    toggle: (id: string) => void
  ) => items.length > 0 && (
    <div className="border border-gray-200 rounded-lg p-3">
      <p className="text-sm font-medium text-gray-700 mb-2">{title}</p>
      <div className="space-y-1.5 max-h-48 overflow-y-auto">
        {items.map(x => {
          const unpriced = x.supplier_cost == null && x.selling_price == null
          const label = x.selling_price != null
            ? t('{price} set', { price: rateFigure(x.selling_price) })
            : x.supplier_cost != null
            ? t('{price} cost + margin', { price: rateFigure(x.supplier_cost) })
            : t('not priced')
          return (
            <label key={x.id} className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selected.includes(x.id)}
                onChange={() => toggle(x.id)}
                className="w-4 h-4 mt-0.5 text-primary-500 rounded"
              />
              <span className="text-sm leading-tight">
                {x.name}
                <span className={`block text-xs ${unpriced ? 'text-red-600' : 'text-gray-500'}`}>
                  {label} · {x.unit === 'per_person' ? t('per person') : t('per booking')}
                </span>
              </span>
            </label>
          )
        })}
      </div>
    </div>
  )

  // What the price is calculated from. The quote save sends the same inputs
  // and the server prices them again — the figures shown here are a preview.
  const pricingInputs = (optionalIds: string[]) => ({
    variation_id: variationId,
    num_pax: numPax,
    travel_date: travelDate,
    is_eur_passport: isEurPassport,
    ...markupInputs,
    tour_leader_included: tourLeaderIncluded,
    guide_grade: guideGrade,
    guide_mode: guideMode,
    language,
    extras: selectedExtraIds,
    selected_optional_ids: optionalIds
  })
  // The inputs of the price on screen: changing a field after calculating
  // must not save a quote for inputs nobody has seen priced.
  const [pricedInputs, setPricedInputs] = useState<ReturnType<typeof pricingInputs> | null>(null)

  const calculatePrice = async (optionalIdsOverride?: string[]) => {
    // Priced from the argument when given — state has not updated yet when a
    // checkbox handler calls this.
    const optionalIds = optionalIdsOverride ?? selectedOptionals
    setLoading(true)
    setError(null)
    setSavedQuote(null)
    try {
      const res = await fetch('/api/b2b/calculate-price', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pricingInputs(optionalIds))
      })
      const data = await res.json()
      if (data.success) {
        setResult(data.data)
        setPricedInputs(pricingInputs(optionalIds))
      }
      else setError(t(data.error || 'Failed to calculate price'))
    } catch (err) {
      setError(t('Failed to calculate price'))
    } finally {
      setLoading(false)
    }
  }

  const generateRateSheet = async () => {
    setGeneratingSheet(true)
    try {
      const res = await fetch('/api/b2b/calculate-price', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variation_id: variationId,
          num_pax: 2,
          travel_date: travelDate,
          is_eur_passport: isEurPassport,
          ...markupInputs,
          tour_leader_included: tourLeaderIncluded,
          guide_grade: guideGrade,
          guide_mode: guideMode,
          language,
          extras: selectedExtraIds,
          selected_optional_ids: selectedOptionals
        })
      })
      const data = await res.json()
      
      if (data.success && data.data.pax_pricing_table) {
        const sheet: RateSheetRow[] = data.data.pax_pricing_table
          .filter((row: any) => row.numPax <= 10)
          .map((row: any) => {
            const pricing = tourLeaderIncluded ? row.withLeader : row.withoutLeader
            return {
              pax: row.numPax,
              total_cost: pricing.totalCost,
              margin_amount: pricing.marginAmount,
              selling_price: pricing.sellingPrice,
              price_per_person: pricing.pricePerPerson,
              on_request: pricing.onRequest === true,
            }
          })
        setRateSheet(sheet)
      } else if (data.success) {
        // A programme that lists its own services is priced one size at a
        // time (that path has no table of its own) — it used to fail here.
        const sizes = Array.from({ length: 10 }, (_, i) => i + 1)
        const rows = await Promise.all(sizes.map(async pax => {
          const r = await fetch('/api/b2b/calculate-price', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              variation_id: variationId, num_pax: pax, travel_date: travelDate,
              is_eur_passport: isEurPassport, ...markupInputs,
              tour_leader_included: tourLeaderIncluded, guide_grade: guideGrade, guide_mode: guideMode,
              language, extras: selectedExtraIds, selected_optional_ids: selectedOptionals,
            }),
          }).then(x => x.json()).catch(() => null)
          const d = r?.success ? r.data : null
          return d ? {
            pax, total_cost: d.total_cost, margin_amount: d.margin_amount,
            selling_price: d.selling_price, price_per_person: d.price_per_person,
          } : null
        }))
        const sheet = rows.filter((x): x is RateSheetRow => x !== null)
        if (sheet.length === sizes.length) setRateSheet(sheet)
        else setError(t('Some group sizes could not be priced — the rate sheet was not made'))
      } else {
        setError(t(data.error || 'Failed to generate rate sheet'))
      }
    } catch (err) {
      setError(t('Failed to generate rate sheet'))
    } finally {
      setGeneratingSheet(false)
    }
  }

  const handleSaveQuote = async (allowIncomplete = false, sent: 'ask' | 'change' | 'new' = 'ask') => {
    if (!result || !pricedInputs) return
    
    setSaving(true)
    setError(null)
    
    try {
      // Opened from the Quote Builder on the quote it just made (?quote=…):
      // saving reprices that quote rather than adding a second one.
      const linkedQuoteId = linkedQuote
      const res = await fetch('/api/b2b/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variation_id: variationId,
          partner_id: quoteForm.partner_id || null,
          client_name: quoteForm.client_name || null,
          client_email: quoteForm.client_email || null,
          client_phone: quoteForm.client_phone || null,
          client_nationality: quoteForm.client_nationality || null,
          // Priced again on the server from the inputs of the price shown;
          // the totals, services and rate sheet are never sent.
          pricing: pricedInputs,
          include_rate_sheet: rateSheet.length > 0,
          notes: quoteForm.notes || null,
          ...(linkedQuoteId && sent !== 'new' ? { quote_id: linkedQuoteId } : {}),
          ...(sent === 'change' ? { update_sent: true } : {}),
          ...(allowIncomplete ? { allow_incomplete: true } : {}),
        })
      })
      
      const data = await res.json()

      // The partner has this quote: changed only when staff say so.
      if (data.reason === 'sent' && sent === 'ask') {
        setSaving(false)
        const answer = await dialog.choose({
          title: t('{number} was already sent', { number: data.number }),
          message: t('Make a new quote and leave the one the partner has as it is, or change theirs?'),
          confirmText: t('Make a new quote'),
          otherText: t('Change {number}', { number: data.number }),
        })
        if (answer) await handleSaveQuote(allowIncomplete, answer === 'other' ? 'change' : 'new')
        return
      }

      // Services with no rate: the price is short of them. Saved only when
      // the operator chooses to keep it as it is.
      if (data.incomplete && !allowIncomplete) {
        setSaving(false)
        const holes = (data.holes || []) as { message: string }[]
        const ok = await dialog.confirm({
          title: t('Incomplete price'),
          message: `${t(data.error)}\n\n${holes.map(h => `• ${t(h.message)}`).join('\n')}\n\n${t('Save the quote anyway? Add the missing rates before sending it to a partner.')}`,
          confirmText: t('Save anyway'),
          variant: 'warning',
        })
        if (ok) await handleSaveQuote(true, sent)
        return
      }
      
      if (data.success) {
        setSavedQuote({
          id: data.data.id,
          quote_number: data.data.quote_number,
          // Rates changed between the calculation and the save: the quote
          // holds the current price, so say so rather than let the screen
          // disagree with it.
          repricedTo: Number(data.data.selling_price) !== Number(result.selling_price)
            ? Number(data.data.selling_price)
            : null
        })
        setShowSaveModal(false)
        // Reset form
        setQuoteForm({
          partner_id: '',
          client_name: '',
          client_email: '',
          client_phone: '',
          client_nationality: '',
          notes: ''
        })
      } else {
        setError(t(data.error || 'Failed to save quote'))
      }
    } catch (err) {
      setError(t('Failed to save quote'))
    } finally {
      setSaving(false)
    }
  }

  const exportToCSV = () => {
    if (rateSheet.length === 0) return
    const guideSuffix = guideMode === 'throughout' ? ` (+1 Guide${guideGrade ? ` ${guideGradeLabel(guideGrade)}` : ''})` : ''
    const tourLeaderSuffix = (tourLeaderIncluded ? ' (+1 TL)' : ' (+0)') + guideSuffix
    const cur = result?.currency || rateCurrency
    const headers = ['Passengers', `Total Cost (${cur})`, `Markup (${cur})`, `Selling Price (${cur})`, `Per Person (${cur})`]
    const rows = rateSheet.map(row => row.on_request ? [row.pax, 'On request', '', '', ''] : [
      row.pax,
      row.total_cost.toFixed(2),
      row.margin_amount.toFixed(2),
      row.selling_price.toFixed(2),
      row.price_per_person.toFixed(2)
    ])
    const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `rate-sheet-${result?.variation_name || 'tour'}${tourLeaderSuffix}-${travelDate}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Show loading state while checking auth/tenant
  if (authLoading || tenantLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
      </div>
    )
  }

  // Prevent flash of content before redirect
  if (!user || !tenant) {
    return null
  }

  // Authorization check
  if (!isManager) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <XCircle className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900 mb-2">{t('Access Denied')}</h1>
          <p className="text-gray-600 mb-4">{t('You need manager permissions to access the B2B calculator.')}</p>
          <button
            type="button"
            onClick={() => router.push('/dashboard')}
            className="px-4 py-2 bg-primary-500 text-white rounded-lg hover:bg-[#4a5c35]"
          >
            {t('Return to Dashboard')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      {/* Tenant Context */}
      <div className="mb-4 flex items-center gap-2 text-sm text-gray-600">
        <Building2 className="w-4 h-4" />
        <span>{tenant.company_name}</span>
      </div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/tours/manage" className="p-2 hover:bg-gray-200 rounded-lg">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-primary-500" /> {t('B2B Price Calculator')}
            </h1>
            <p className="text-sm text-gray-500">{t('Calculate dynamic pricing based on actual rates')}</p>
          </div>
        </div>
        <Link 
          href="/quotes?tab=b2b" 
          className="flex items-center gap-2 px-4 py-2 text-sm border rounded-lg hover:bg-gray-50"
        >
          <FileText className="w-4 h-4" />
          {t('View Saved Quotes')}
        </Link>
      </div>

      {/* Success Message */}
      {savedQuote && (
        <div className="mb-6 bg-green-50 border border-green-200 rounded-lg p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-green-600" />
            <div>
              <p className="text-sm font-medium text-green-800">{t('Quote saved successfully!')}</p>
              <p className="text-sm text-green-600">{t('Reference:')} <span className="font-mono font-bold">{savedQuote.quote_number}</span></p>
              {savedQuote.repricedTo !== null && (
                <p className="text-sm text-amber-700">{t('Rates changed since this price was calculated — the quote was saved at {price}.', { price: money(savedQuote.repricedTo) })}</p>
              )}
            </div>
          </div>
          <Link
            href={`/quotes/b2b/${savedQuote.id}`}
            className="px-3 py-1.5 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            {t('View Quote')}
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calculator Panel */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h2 className="text-lg font-semibold mb-4">{t('Calculate Price')}</h2>
            <div className="space-y-4">
              {/* Number of Passengers */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <Users className="w-4 h-4 inline mr-1" />{t('Number of Passengers')}
                </label>
                <input
                  type="number"
                  value={numPax}
                  onChange={(e) => setNumPax(parseInt(e.target.value) || 1)}
                  min="1"
                  max="50"
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                />
              </div>

              {/* Tour Leader Toggle (+0/+1) */}
              <div className="bg-gray-50 rounded-lg p-3">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <UserPlus className="w-4 h-4 inline mr-1" />{t('Tour Leader')}
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setTourLeaderIncluded(false)}
                    className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      !tourLeaderIncluded
                        ? 'bg-primary-500 text-white'
                        : 'bg-white border text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {t('+0 (No TL)')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTourLeaderIncluded(true)}
                    className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      tourLeaderIncluded
                        ? 'bg-primary-500 text-white'
                        : 'bg-white border text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {t('+1 (With TL)')}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {tourLeaderIncluded 
                    ? t('Tour leader costs (meals, entrance, single room) distributed across paying guests')
                    : t('Standard calculation without tour leader')}
                </p>
              </div>

              {/* Throughout Guide (+1) — B-item 1 */}
              <div className="bg-gray-50 rounded-lg p-3">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <UserPlus className="w-4 h-4 inline mr-1" />{t('Guide')}
                </label>
                <div className="flex gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => setGuideMode('spot')}
                    className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      guideMode === 'spot'
                        ? 'bg-primary-500 text-white'
                        : 'bg-white border text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {t(guideModeLabel('spot') || 'Spot')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuideMode('throughout')}
                    className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      guideMode === 'throughout'
                        ? 'bg-primary-500 text-white'
                        : 'bg-white border text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {t(guideModeLabel('throughout') || 'Throughout')} (+1)
                  </button>
                </div>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  aria-label={t('Guide language')}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white mb-2"
                >
                  {guideLanguages.length === 0 && <option value="">{t('Guide language…')}</option>}
                  {guideLanguages.map(l => (
                    <option key={l.key} value={l.key} disabled={!l.hasRate}>{l.label}{l.hasRate ? '' : ` — ${t('no rate')}`}</option>
                  ))}
                </select>
                {/* The agency's own grades (Settings → Your vocabulary); the
                    first is the default. It offered Egyptologist and Senior only. */}
                <select
                  value={guideGrade || guideGradeItems[0]?.key || ''}
                  onChange={(e) => setGuideGrade(e.target.value === guideGradeItems[0]?.key ? '' : e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white"
                >
                  {guideGradeItems.map((g, i) => (
                    <option key={g.key} value={g.key}>{t(g.label)}{i === 0 ? ` (${t('default')})` : ''}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-2">
                  {guideMode === 'throughout'
                    ? t('One guide travels the whole trip: fee every day, bed each night at the property’s guide rate, meals at group rates for small parties. The vehicle is chosen for the travellers only.')
                    : t('Per-city guide on sightseeing days only (the historical model).')}
                </p>
              </div>

              {/* Travel Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <Calendar className="w-4 h-4 inline mr-1" />{t('Travel Date')}
                </label>
                <input
                  type="date"
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                />
              </div>

              {/* Passport Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <Globe className="w-4 h-4 inline mr-1" />{t('Passport Type')}
                </label>
                <select
                  value={isEurPassport ? 'eur' : 'non-eur'}
                  onChange={(e) => setIsEurPassport(e.target.value === 'eur')}
                  className="w-full px-3 py-2 border rounded-lg bg-white"
                >
                  <option value="eur">{t('European Passport')}</option>
                  <option value="non-eur">{t('Non-European Passport')}</option>
                </select>
              </div>

              {/* Partner — picking one applies its default margin (B2B Partners).
                  It is the same choice the Save dialog offers. */}
              {partners.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <Building2 className="w-4 h-4 inline mr-1" />{t('Partner')}
                  </label>
                  <select
                    value={quoteForm.partner_id}
                    onChange={(e) => {
                      const picked = partners.find(p => p.id === e.target.value)
                      setQuoteForm({ ...quoteForm, partner_id: e.target.value })
                      pickPartnerMarkup(partners.find(p => p.id === quoteForm.partner_id), picked)
                    }}
                    className="w-full px-3 py-2 border rounded-lg bg-white"
                  >
                    <option value="">{t('No partner / Direct client')}</option>
                    {partners.map(partner => (
                      <option key={partner.id} value={partner.id}>
                        {partner.company_name}{partner.default_margin_percent != null ? ` · ${t('{percent}%', { percent: partner.default_margin_percent })}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Markup on cost */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <TrendingUp className="w-4 h-4 inline mr-1" />{t('Markup (%)')}
                </label>
                <MarkupControl
                  general={markup.general}
                  byType={markup.byType}
                  overall={result && pricedInputs && result.markup_rules && sameMarkupByType(pricedInputs.markup_by_type, markup.byType) && pricedInputs.margin_percent === markupInputs.margin_percent ? result.margin_percent : null}
                  onChange={setMarkup}
                  align="left"
                  inputClassName="w-full min-w-0 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
                />
              </div>

              {/* Catalogue extras — priced through the engine like any line:
                  cost + this quote's margin, or the operator's set price as-is.
                  The programme's own OPTIONS appear under the results, chosen
                  one by one. */}
              {renderPicker(t('Extras'), availableExtras, selectedExtraIds, toggleExtra)}

              {/* Calculate Button */}
              <button
                onClick={() => calculatePrice()}
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary-500 text-white rounded-lg hover:bg-[#4a5c35] font-medium disabled:opacity-50"
              >
                {loading ? (
                  <><Loader2 className="w-4 h-4 animate-spin" />{t('Calculating...')}</>
                ) : (
                  <><Calculator className="w-4 h-4" />{t('Calculate Price')}</>
                )}
              </button>

              {/* Generate Rate Sheet Button */}
              <button
                onClick={generateRateSheet}
                disabled={generatingSheet}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 border text-gray-700 rounded-lg hover:bg-gray-50 font-medium disabled:opacity-50"
              >
                {generatingSheet ? (
                  <><Loader2 className="w-4 h-4 animate-spin" />{t('Generating...')}</>
                ) : (
                  <><FileSpreadsheet className="w-4 h-4" />{t('Generate Rate Sheet (1-10 pax)')}</>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Results Panel */}
        <div className="lg:col-span-2 space-y-6">
          {/* Error Display */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-500" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Pricing Result */}
          {result && (
            <>
              {result.complete === false && result.holes && result.holes.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <p className="text-sm font-semibold text-red-700 mb-1 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" /> {t('Incomplete pricing — {count} item(s) have no rate', { count: result.holes.length })}
                  </p>
                  <ul className="text-xs text-red-600 space-y-0.5">
                    {result.holes.map((h, i) => (
                      <li key={i}>• {t(h.message)}</li>
                    ))}
                  </ul>
                  <p className="text-xs text-red-500 mt-1.5">
                    {t('Add the missing rates before sending this rate sheet to a partner.')}
                  </p>
                </div>
              )}
              {/* Notes that do not stop a price but the operator should see —
                  chiefly a cruise whose sailing days do not match the travel
                  date. The price is real; the booking may not be. */}
              {result.warnings && result.warnings.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <p className="text-sm font-semibold text-amber-800 mb-1 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" /> {t('Check this — {count} note(s)', { count: result.warnings.length })}
                  </p>
                  <ul className="text-xs text-amber-700 space-y-0.5">
                    {result.warnings.map((w, i) => (
                      <li key={i}>• {t(w)}</li>
                    ))}
                  </ul>
                  <p className="text-xs text-amber-600 mt-1.5">
                    {t('The price is correct, but confirm the itinerary can be booked as dated.')}
                  </p>
                </div>
              )}
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-semibold">{result.template_name}</h2>
                    <p className="text-sm text-gray-500">{result.variation_name}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {result.tour_leader_included && (
                      <span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                        {t('+1 Tour Leader')}
                      </span>
                    )}
                    {/* Your own season, from Settings → Seasonal Premiums. The badge
                        showed a built-in Egypt calendar (December–April "high")
                        that priced nothing. */}
                    {result.season_name && (
                      <span className="px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                        {result.season_name} +{t('{percent}%', { percent: result.season_percent ?? 0 })}
                      </span>
                    )}
                  </div>
                </div>

                {/* The engine's num_pax is the paying guests; the leader travels on top. */}
                {result.tour_leader_included && result.num_pax > 0 && (
                  <div className="mb-4 p-3 bg-blue-50 rounded-lg text-sm text-blue-800">
                    <strong>{t('Group:')}</strong> {t('{total} total ({paying} paying guests + 1 tour leader)', { total: result.num_pax + 1, paying: result.num_pax })}
                    {typeof result.tour_leader_cost === 'number' && result.tour_leader_cost > 0 && (
                      <span className="ml-2">• <strong>{t('TL Cost:')}</strong> {money(result.tour_leader_cost)}</span>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-4 gap-4">
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-xs text-gray-500 mb-1">{t('Total Cost')}</p>
                    <p className="text-xl font-bold">{money(result.total_cost)}</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-xs text-gray-500 mb-1">{t('Markup ({percent}%)', { percent: result.margin_percent })}</p>
                    <p className="text-xl font-bold text-green-600">{money(result.margin_amount)}</p>
                    {(result.season_premium ?? 0) > 0 && (
                      <p className="text-xs text-amber-700 mt-1">{t('+ {price} {season} premium', { price: money(result.season_premium ?? 0), season: result.season_name ?? '' })}</p>
                    )}
                  </div>
                  <div className="bg-primary-500/10 rounded-lg p-4">
                    <p className="text-xs text-gray-500 mb-1">{t('Selling Price')}</p>
                    <p className="text-xl font-bold text-primary-500">{money(result.selling_price)}</p>
                  </div>
                  <div className="bg-primary-500/10 rounded-lg p-4">
                    <p className="text-xs text-gray-500 mb-1">{t('Per Person')}</p>
                    <p className="text-xl font-bold text-primary-500">{money(result.price_per_person)}</p>
                  </div>
                </div>

                {/* Single Supplement Display */}
                {/* `> 0` alone: `0 && …` renders a bare "0" under the totals. */}
                {typeof result.single_supplement === 'number' && result.single_supplement > 0 && (
                  <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-amber-800">
                        {t('Single Supplement (for solo travelers)')}
                      </span>
                      <span className="text-lg font-bold text-amber-700">
                        {money(result.single_supplement)}
                      </span>
                    </div>
                    <p className="text-xs text-amber-600 mt-1">
                      {t('Additional charge per person for single room occupancy')}
                    </p>
                  </div>
                )}

                {/* Save Quote Button */}
                <div className="mt-4 pt-4 border-t">
                  <button
                    onClick={() => setShowSaveModal(true)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium"
                  >
                    <Save className="w-4 h-4" />
                    {linkedQuote ? t('Update Quote') : t('Save as Quote')}
                  </button>
                </div>
              </div>

              {/* Cost Breakdown Table */}
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <h3 className="text-base font-semibold mb-4">{t('Cost Breakdown')}</h3>
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium text-gray-600">{t('Service')}</th>
                      <th className="px-4 py-2 text-center font-medium text-gray-600">{t('Source')}</th>
                      <th className="px-4 py-2 text-center font-medium text-gray-600">{t('Mode')}</th>
                      <th className="px-4 py-2 text-right font-medium text-gray-600">{t('Qty')}</th>
                      <th className="px-4 py-2 text-right font-medium text-gray-600">{t('Unit')}</th>
                      <th className="px-4 py-2 text-right font-medium text-gray-600">{t('Total')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {groupByDay(orderedServices, s => s.day_number).map(group => (
                      <Fragment key={group.day ?? 'whole-trip'}>
                        {/* Where each day starts. The table was a flat list, so
                            checking a quote against the programme meant
                            counting rows. */}
                        <DayBandRow day={group.day} columns={6} />
                        {group.lines.map((service, idx) => (
                      <tr key={idx} className={service.unpriced ? 'bg-red-50' : 'hover:bg-gray-50'}>
                        <td className="px-4 py-2">
                          <span className={service.unpriced ? 'text-red-700 font-medium' : undefined}>
                            {service.service_name}
                          </span>
                          {/* A service with no rate is listed in its day at 0
                              with the reason, instead of only in the banner
                              above — the operator reads the day, not a list. */}
                          {service.unpriced && service.issue && (
                            <p className="text-xs text-red-600">{t(service.issue)}</p>
                          )}
                          {service.expired && <p className="text-xs text-amber-800">{t('Price {note}', { note: service.expired.note })}</p>}
                          {service.extra && service.pricing_note && (
                            <p className={`text-xs ${service.extra.cost_known === false ? 'text-red-600' : 'text-gray-500'}`}>
                              {service.pricing_note}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-2 text-center">
                          <span className={`px-2 py-0.5 rounded text-xs ${
                            service.extra
                              ? 'bg-primary-100 text-primary-700'
                              : service.rate_source === 'stored'
                              ? 'bg-gray-100'
                              : service.rate_source === 'manual'
                              ? 'bg-amber-100 text-amber-700'
                              : service.unpriced
                              ? 'bg-red-100 text-red-700'
                              : 'bg-green-100 text-green-700'
                          }`}>
                            {service.unpriced
                              ? t('no rate')
                              : service.extra
                              ? `${service.rate_source === 'variation_option' ? t('Option') : t('Extra')}${service.extra.pinned ? ` · ${t('set price')}` : ''}`
                              : (service.rate_type || service.rate_source)}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-center text-gray-500">{t(MODES[service.quantity_mode] ?? service.quantity_mode)}</td>
                        <td className="px-4 py-2 text-right">{service.quantity}</td>
                        <td className="px-4 py-2 text-right">{money(service.unit_cost)}</td>
                        <td className="px-4 py-2 text-right font-medium">{money(service.line_total)}</td>
                      </tr>
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50 font-medium">
                    <tr>
                      <td colSpan={5} className="px-4 py-2 text-right">{t('Subtotal:')}</td>
                      <td className="px-4 py-2 text-right">{money(result.subtotal_cost)}</td>
                    </tr>
                    {result.tour_leader_included && typeof result.tour_leader_cost === 'number' && result.tour_leader_cost > 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-2 text-right text-blue-600">{t('Tour Leader Cost:')}</td>
                        <td className="px-4 py-2 text-right text-blue-600">{money(result.tour_leader_cost)}</td>
                      </tr>
                    )}
                    <tr>
                      <td colSpan={5} className="px-4 py-2 text-right text-green-600">{t('Markup ({percent}%)', { percent: result.margin_percent })}:</td>
                      <td className="px-4 py-2 text-right text-green-600">{money(result.margin_amount)}</td>
                    </tr>
                    {(result.season_premium ?? 0) > 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-2 text-right text-amber-700">{t('{season} premium (+{percent}%):', { season: result.season_name ?? '', percent: result.season_percent ?? 0 })}</td>
                        <td className="px-4 py-2 text-right text-amber-700">{money(result.season_premium ?? 0)}</td>
                      </tr>
                    )}
                    <tr className="text-lg">
                      <td colSpan={5} className="px-4 py-2 text-right text-primary-500">{t('Total:')}</td>
                      <td className="px-4 py-2 text-right text-primary-500">{money(result.selling_price)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}

          {/* ============================================
              Optional services — chosen one by one
              ============================================
              The customer picks the ones they want. Ticking re-prices
              immediately, and what is ticked here is what travels into the
              quote as a real service. Mirrors travel-ops-pro. */}
          {result?.optional_services && result.optional_services.length > 0 && (
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <h3 className="text-base font-semibold mb-1">{t('Options for this programme')}</h3>
              <p className="text-xs text-gray-500 mb-3">{t('Tick an option to add it to the quote. A price the operator set is charged as-is; otherwise cost plus this quote\'s margin.')}</p>
              <div className="divide-y">
                {result.optional_services.map(opt => (
                  <label key={opt.service_id} className="flex items-center justify-between gap-3 py-2 cursor-pointer">
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={opt.is_selected ?? false}
                        disabled={loading}
                        onChange={e => {
                          const next = e.target.checked
                            ? [...selectedOptionals, opt.service_id]
                            : selectedOptionals.filter(id => id !== opt.service_id)
                          setSelectedOptionals(next)
                          // Priced from `next`, not from state — state has
                          // not updated by the time this runs.
                          void calculatePrice(next)
                        }}
                        className="w-4 h-4 text-primary-500 rounded flex-shrink-0"
                      />
                      <span className="text-sm truncate">
                        {opt.service_name}
                        {opt.day_number != null && (
                          <span className="text-gray-400"> · {t('Day {n}', { n: opt.day_number })}</span>
                        )}
                      </span>
                    </span>
                    <span className="text-sm text-gray-700 flex-shrink-0 text-right">
                      {/* What the CUSTOMER pays, not what the option costs us —
                          and when the operator set that price, say so. */}
                      +{total(opt.selling_price ?? opt.line_total, rateCurrency)}
                      {opt.price_basis === 'operator_price' && (
                        <span className="block text-xs text-gray-400">{t('operator price · no margin added')}</span>
                      )}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Rate Sheet */}
          {rateSheet.length > 0 && (
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-semibold">{t('Rate Sheet')}</h3>
                  {tourLeaderIncluded && (
                    <p className="text-xs text-blue-600">{t('+1 Tour Leader included in calculations')}</p>
                  )}
                </div>
                <button
                  onClick={exportToCSV}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm border rounded-lg hover:bg-gray-50"
                >
                  <Download className="w-4 h-4" />{t('Export CSV')}
                </button>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-2 text-center font-medium text-gray-600">{t('Pax')}</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">{t('Cost')}</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">{t('Markup')}</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">{t('Selling')}</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">{t('Per Person')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rateSheet.map((row) => (
                    <tr key={row.pax} className={`hover:bg-gray-50 ${row.pax === numPax ? 'bg-primary-500/5' : ''}`}>
                      <td className="px-4 py-2 text-center font-medium">
                        {row.pax}
                        {tourLeaderIncluded && <span className="text-xs text-blue-500 ml-1">(+1)</span>}
                      </td>
                      {row.on_request ? (
                        <td colSpan={4} className="px-4 py-2 text-right text-gray-500">{t('On request: no vehicle seats this many on every route')}</td>
                      ) : (<>
                      <td className="px-4 py-2 text-right">{money(row.total_cost)}</td>
                      <td className="px-4 py-2 text-right text-green-600">{money(row.margin_amount)}</td>
                      <td className="px-4 py-2 text-right font-medium">{money(row.selling_price)}</td>
                      <td className="px-4 py-2 text-right font-bold text-primary-500">{money(row.price_per_person)}</td>
                      </>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Save Quote Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Save className="w-5 h-5 text-primary-500" />
                {t('Save Quote')}
              </h2>
              <button onClick={() => setShowSaveModal(false)} className="p-2 hover:bg-gray-100 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              {/* Partner Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <Building2 className="w-4 h-4 inline mr-1" />{t('Partner (Optional)')}
                </label>
                <select
                  value={quoteForm.partner_id}
                  onChange={(e) => setQuoteForm({ ...quoteForm, partner_id: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg bg-white focus:ring-2 focus:ring-primary-500 outline-none"
                >
                  <option value="">{t('No partner / Direct client')}</option>
                  {partners.map(partner => (
                    <option key={partner.id} value={partner.id}>
                      {partner.company_name} ({partner.partner_code})
                    </option>
                  ))}
                </select>
                {(() => {
                  const picked = partners.find(p => p.id === quoteForm.partner_id)
                  if (!picked || picked.default_margin_percent == null || !result) return null
                  if (Number(picked.default_margin_percent) === Number(result.margin_percent)) return null
                  return (
                    <p className="text-xs text-amber-700 mt-1">
                      {t('{name}\'s default margin is {theirs}%; this quote was priced at {percent}%. To price it at theirs, pick the partner beside the margin and calculate again.', { name: picked.company_name, theirs: picked.default_margin_percent, percent: result.margin_percent })}
                    </p>
                  )
                })()}
              </div>

              <div className="border-t pt-4">
                <p className="text-sm font-medium text-gray-700 mb-3">{t('Client Details (Optional)')}</p>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-xs text-gray-600 mb-1">
                      <User className="w-3 h-3 inline mr-1" />{t('Client Name')}
                    </label>
                    <input
                      type="text"
                      value={quoteForm.client_name}
                      onChange={(e) => setQuoteForm({ ...quoteForm, client_name: e.target.value })}
                      placeholder={t('John Smith')}
                      className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">
                      <Mail className="w-3 h-3 inline mr-1" />{t('Email')}
                    </label>
                    <input
                      type="email"
                      value={quoteForm.client_email}
                      onChange={(e) => setQuoteForm({ ...quoteForm, client_email: e.target.value })}
                      placeholder={t('john@example.com')}
                      className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">
                      <Phone className="w-3 h-3 inline mr-1" />{t('Phone')}
                    </label>
                    <input
                      type="tel"
                      value={quoteForm.client_phone}
                      onChange={(e) => setQuoteForm({ ...quoteForm, client_phone: e.target.value })}
                      placeholder="+1 234 567 8900"
                      className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                    />
                  </div>
                  
                  <div className="col-span-2">
                    <label className="block text-xs text-gray-600 mb-1">
                      <Globe className="w-3 h-3 inline mr-1" />{t('Nationality')}
                    </label>
                    <input
                      type="text"
                      value={quoteForm.client_nationality}
                      onChange={(e) => setQuoteForm({ ...quoteForm, client_nationality: e.target.value })}
                      placeholder={t('American, British, etc.')}
                      className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs text-gray-600 mb-1">{t('Notes')}</label>
                <textarea
                  value={quoteForm.notes}
                  onChange={(e) => setQuoteForm({ ...quoteForm, notes: e.target.value })}
                  placeholder={t('Any special requests or notes...')}
                  rows={2}
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500 outline-none resize-none"
                />
              </div>

              {/* Quote Summary */}
              <div className="bg-gray-50 rounded-lg p-3 text-sm">
                <div className="flex justify-between mb-1">
                  <span className="text-gray-600">{t('Tour:')}</span>
                  <span className="font-medium">{result?.template_name}</span>
                </div>
                <div className="flex justify-between mb-1">
                  <span className="text-gray-600">{t('Pax:')}</span>
                  <span className="font-medium">{result?.num_pax} {result?.tour_leader_included ? `(${t('+1 TL')})` : ''}</span>
                </div>
                <div className="flex justify-between mb-1">
                  <span className="text-gray-600">{t('Travel Date:')}</span>
                  <span className="font-medium">{uiLanguage === 'en' || !result?.travel_date ? result?.travel_date : longDay(result.travel_date)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t mt-2">
                  <span className="text-gray-600">{t('Selling Price:')}</span>
                  <span className="font-bold text-primary-500">{money(result?.selling_price)}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-3 px-6 py-4 border-t bg-gray-50 rounded-b-lg">
              <button
                onClick={() => setShowSaveModal(false)}
                className="flex-1 px-4 py-2 text-sm border rounded-lg hover:bg-white font-medium"
              >
                {t('Cancel')}
              </button>
              <button
                onClick={() => handleSaveQuote()}
                disabled={saving}
                className="flex-1 px-4 py-2 text-sm bg-primary-500 text-white rounded-lg hover:bg-[#4a5c35] font-medium disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {saving ? (
                  <><Loader2 className="w-4 h-4 animate-spin" />{t('Saving...')}</>
                ) : (
                  <><Save className="w-4 h-4" />{t('Save Quote')}</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}