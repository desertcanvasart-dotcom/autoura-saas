'use client'

import { use, useState, useEffect } from 'react'
import { createClient } from '@/app/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuoteWords } from '@/components/quotes/useQuoteWords'
import { VocabSelect } from '@/components/vocabulary'
import {
  ArrowLeft, Save, Loader2, AlertCircle
} from 'lucide-react'

interface B2BQuote {
  id: string
  quote_number: string
  tier: string
  tour_leader_included: boolean
  currency: string
  ppd_accommodation: number
  ppd_cruise: number
  single_supplement: number
  fixed_transport: number
  fixed_guide: number
  fixed_other: number
  pp_entrance_fees: number
  pp_meals: number
  pp_tips: number
  pp_domestic_flights: number
  tour_leader_cost: number | null
  status: string
  valid_from: string | null
  valid_until: string | null
  season: string | null
  internal_notes: string | null
  terms_and_conditions: string | null
  b2b_partners: {
    company_name: string
  } | null
  itineraries: {
    trip_name: string | null
    total_days: number | null
  } | null
}

// params is a Promise in a client page (Next 15+): reading params.id
// directly gave undefined, and the page asked for quote "undefined".
export default function EditB2BQuotePage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise)
  const supabase = createClient()
  const router = useRouter()
  const { t, amount } = useQuoteWords()

  const [quote, setQuote] = useState<B2BQuote | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Form state
  const [tier, setTier] = useState('standard')
  const [tourLeaderIncluded, setTourLeaderIncluded] = useState(false)
  const [currency, setCurrency] = useState('EUR')

  // PPD costs
  const [ppdAccommodation, setPpdAccommodation] = useState(0)
  const [ppdCruise, setPpdCruise] = useState(0)
  const [singleSupplement, setSingleSupplement] = useState(0)

  // Fixed costs
  const [fixedTransport, setFixedTransport] = useState(0)
  const [fixedGuide, setFixedGuide] = useState(0)
  const [fixedOther, setFixedOther] = useState(0)

  // Per-person costs
  const [ppEntranceFees, setPpEntranceFees] = useState(0)
  const [ppMeals, setPpMeals] = useState(0)
  const [ppTips, setPpTips] = useState(0)
  const [ppDomesticFlights, setPpDomesticFlights] = useState(0)

  // Tour leader
  const [tourLeaderCost, setTourLeaderCost] = useState(0)

  // Validity & metadata
  const [status, setStatus] = useState('draft')
  const [validFrom, setValidFrom] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [season, setSeason] = useState('')
  const [internalNotes, setInternalNotes] = useState('')
  const [termsAndConditions, setTermsAndConditions] = useState('')

  useEffect(() => {
    fetchQuote()
  }, [params.id])

  const fetchQuote = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('b2b_quotes')
        .select(`
          *,
          b2b_partners (
            company_name
          ),
          itineraries (
            trip_name,
            total_days
          )
        `)
        .eq('id', params.id)
        .single()

      if (error) throw error

      setQuote(data)

      // Populate form
      setTier(data.tier)
      setTourLeaderIncluded(data.tour_leader_included)
      setCurrency(data.currency)

      setPpdAccommodation(data.ppd_accommodation)
      setPpdCruise(data.ppd_cruise)
      setSingleSupplement(data.single_supplement)

      setFixedTransport(data.fixed_transport)
      setFixedGuide(data.fixed_guide)
      setFixedOther(data.fixed_other)

      setPpEntranceFees(data.pp_entrance_fees)
      setPpMeals(data.pp_meals)
      setPpTips(data.pp_tips)
      setPpDomesticFlights(data.pp_domestic_flights)

      setTourLeaderCost(data.tour_leader_cost ?? 0)

      setStatus(data.status)
      setValidFrom(data.valid_from || '')
      setValidUntil(data.valid_until || '')
      setSeason(data.season || '')
      setInternalNotes(data.internal_notes || '')
      setTermsAndConditions(data.terms_and_conditions || '')

    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!quote) return

    try {
      setSaving(true)
      setError(null)

      const response = await fetch(`/api/quotes/b2b/${quote.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tier,
          tour_leader_included: tourLeaderIncluded,
          currency,
          ppd_accommodation: ppdAccommodation,
          ppd_cruise: ppdCruise,
          single_supplement: singleSupplement,
          fixed_transport: fixedTransport,
          fixed_guide: fixedGuide,
          fixed_other: fixedOther,
          pp_entrance_fees: ppEntranceFees,
          pp_meals: ppMeals,
          pp_tips: ppTips,
          pp_domestic_flights: ppDomesticFlights,
          tour_leader_cost: tourLeaderCost,
          status,
          valid_from: validFrom || null,
          valid_until: validUntil || null,
          season: season || null,
          internal_notes: internalNotes,
          terms_and_conditions: termsAndConditions,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(t(data.error || 'Failed to update quote'))
      }

      router.push(`/quotes/b2b/${quote.id}`)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-primary-600 animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">{t('Loading quote...')}</p>
        </div>
      </div>
    )
  }

  if (error && !quote) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 max-w-md">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-red-800 text-center mb-2">{t('Error Loading Quote')}</h3>
          <p className="text-sm text-red-600 text-center mb-4">{t(error)}</p>
          <Link
            href="/quotes?tab=b2b"
            className="block w-full px-4 py-2 bg-red-600 text-white rounded-lg font-medium text-center hover:bg-red-700"
          >
            {t('Back to Quotes')}
          </Link>
        </div>
      </div>
    )
  }

  if (!quote) return null

  // Calculate sample pricing for 10 pax to show as preview
  const samplePax = 10
  const totalDays = quote.itineraries?.total_days || 1
  const samplePPD = (ppdAccommodation + ppdCruise) * totalDays * samplePax
  const sampleFixed = fixedTransport + fixedGuide + fixedOther
  const samplePP = (ppEntranceFees + ppMeals + ppTips + ppDomesticFlights) * samplePax
  const sampleTL = tourLeaderIncluded ? tourLeaderCost : 0
  const sampleTotal = samplePPD + sampleFixed + samplePP + sampleTL
  const samplePerPerson = sampleTotal / samplePax

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <Link
                href={`/quotes/b2b/${quote.id}`}
                className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="text-sm font-medium">{t('Back to Quote')}</span>
              </Link>
              <h1 className="text-2xl font-semibold text-gray-900">{t('Edit quote {number}', { number: quote.quote_number })}</h1>
              <p className="text-sm text-gray-500 mt-1">
                {quote.b2b_partners?.company_name} • {quote.itineraries?.trip_name}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="max-w-6xl mx-auto px-4 py-6">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-red-800">{t('Error updating quote')}</p>
              <p className="text-xs text-red-600 mt-1">{t(error)}</p>
            </div>
          </div>
        )}

        <form onSubmit={(e) => handleSubmit(e)} className="space-y-6">
          {/* Basic Configuration */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">{t('Configuration')}</h2>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Service Tier')}
                </label>
                {/* The agency's own tiers (Settings → Vocabulary), not four fixed names. */}
                <VocabSelect kind="tier" value={tier} onChange={setTier} placeholder={null}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Currency')}
                </label>
                {/* Read-only: changing it relabelled the amounts without converting them
                    (EUR 2,500 became "USD 2,500"). A quote in another currency is priced again. */}
                <div className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 text-gray-700">{currency}</div>
                <p className="mt-1 text-xs text-gray-500">{t('The amounts are in this currency. To quote in another, price the trip again.')}</p>
              </div>

              <div>
                <label className="flex items-center gap-2 pt-8">
                  <input
                    type="checkbox"
                    checked={tourLeaderIncluded}
                    onChange={(e) => setTourLeaderIncluded(e.target.checked)}
                    className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                  />
                  <span className="text-sm font-medium text-gray-700">
                    {t('Include Tour Leader (+1)')}
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* PPD Costs */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">{t('Per Person Double (PPD) Costs')}</h2>
            <p className="text-sm text-gray-500 mb-4">{t('Per person per night costs')}</p>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Accommodation (per night)')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={ppdAccommodation}
                  onChange={(e) => setPpdAccommodation(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Cruise (per night)')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={ppdCruise}
                  onChange={(e) => setPpdCruise(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Single Supplement')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={singleSupplement}
                  onChange={(e) => setSingleSupplement(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>
            </div>
          </div>

          {/* Fixed Costs */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">{t('Fixed Costs (Per Trip)')}</h2>
            <p className="text-sm text-gray-500 mb-4">{t('One-time costs regardless of pax count')}</p>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Transportation')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={fixedTransport}
                  onChange={(e) => setFixedTransport(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Guide')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={fixedGuide}
                  onChange={(e) => setFixedGuide(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Other')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={fixedOther}
                  onChange={(e) => setFixedOther(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>
            </div>
          </div>

          {/* Per-Person Costs */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">{t('Per-Person Costs')}</h2>
            <p className="text-sm text-gray-500 mb-4">{t('Costs that scale with passenger count')}</p>

            <div className="grid grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Entrance Fees')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={ppEntranceFees}
                  onChange={(e) => setPpEntranceFees(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Meals')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={ppMeals}
                  onChange={(e) => setPpMeals(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Tips')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={ppTips}
                  onChange={(e) => setPpTips(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Domestic Flights')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={ppDomesticFlights}
                  onChange={(e) => setPpDomesticFlights(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>
            </div>
          </div>

          {/* Tour Leader Cost */}
          {tourLeaderIncluded && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4">{t('Tour Leader Cost')}</h2>

              <div className="max-w-xs">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Total Tour Leader Cost')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={tourLeaderCost}
                  onChange={(e) => setTourLeaderCost(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-amber-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent bg-white"
                  required
                />
                <p className="text-xs text-amber-600 mt-1">{t('Distributed across paying passengers')}</p>
              </div>
            </div>
          )}

          {/* Sample Calculation */}
          <div className="bg-primary-50 border border-primary-200 rounded-xl p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">{t('Sample calculation ({n} travellers)', { n: samplePax })}</h2>

            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">{t('PPD Costs:')}</span>
                  <span className="font-medium">{amount(samplePPD, currency)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">{t('Fixed Costs:')}</span>
                  <span className="font-medium">{amount(sampleFixed, currency)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">{t('Per-Person Costs:')}</span>
                  <span className="font-medium">{amount(samplePP, currency)}</span>
                </div>
                {tourLeaderIncluded && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">{t('Tour Leader:')}</span>
                    <span className="font-medium">{amount(sampleTL, currency)}</span>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-base font-bold">
                  <span className="text-gray-900">{t('Total:')}</span>
                  <span className="text-primary-700">{amount(sampleTotal, currency)}</span>
                </div>
                <div className="flex justify-between text-base font-bold">
                  <span className="text-gray-900">{t('Per Person:')}</span>
                  <span className="text-primary-700">{amount(samplePerPerson, currency)}</span>
                </div>
              </div>
            </div>

            {/* The "Recalculate" button sent recalculate:true, which the API never
                read, and still said "recalculated successfully" — the partner
                kept getting the old prices. Engine-priced quotes keep these
                fields at 0, so rebuilding the table from them would zero it. */}
            <p className="mt-4 pt-4 border-t border-primary-200 text-xs text-primary-700">
              {t('Saving these values does not change the multi-pax pricing table the partner receives. To change partner prices, create a new quote from the itinerary or the B2B calculator.')}
            </p>
          </div>

          {/* Status & Validity */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">{t('Status & Validity')}</h2>

            <div className="grid grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Status')}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                >
                  <option value="draft">{t('Draft')}</option>
                  <option value="sent">{t('Sent')}</option>
                  <option value="accepted">{t('Accepted')}</option>
                  <option value="rejected">{t('Rejected')}</option>
                  <option value="expired">{t('Expired')}</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Valid From')}
                </label>
                <input
                  type="date"
                  value={validFrom}
                  onChange={(e) => setValidFrom(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Valid Until')}
                </label>
                <input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Season')}
                </label>
                <input
                  type="text"
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  placeholder={t('e.g., High Season')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">{t('Notes')}</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Internal Notes')}
                </label>
                <textarea
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder={t('Notes for internal use only...')}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Terms & Conditions')}
                </label>
                <textarea
                  value={termsAndConditions}
                  onChange={(e) => setTermsAndConditions(e.target.value)}
                  rows={5}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder={t('Terms and conditions for this rate sheet...')}
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3">
            <Link
              href={`/quotes/b2b/${quote.id}`}
              className="px-6 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50"
            >
              {t('Cancel')}
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t('Saving...')}
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {t('Save Changes')}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
