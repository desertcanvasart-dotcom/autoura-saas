'use client'

import { use, useState, useEffect } from 'react'
import { createClient } from '@/app/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { b2cPriceInputsChanged, priceB2cQuote, repriceFamilyQuote } from '@/lib/quotes/b2c-quote-price'
import { quoteChildren, quotePriceRows } from '@/lib/quotes/quote-travellers'
import { priceWithSale, quoteSaleEnded, readQuoteSale, utcToday, withoutSale } from '@/lib/promotions/sale'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { showToast } from '@/app/contexts/ToastContext'
import { MARGIN_MAX } from '@/lib/pricing-guards'
import { useQuoteWords } from '@/components/quotes/useQuoteWords'
import { VocabSelect } from '@/components/vocabulary'
import {
  ArrowLeft, Save, Loader2, AlertCircle
} from 'lucide-react'

interface B2CQuote {
  id: string
  quote_number: string
  num_travelers: number
  itinerary_id: string | null
  tier: string
  currency: string
  total_cost: number
  margin_percent: number
  selling_price: number
  price_per_person: number
  child_prices: unknown
  sale: unknown
  season_premium: number | null
  status: string
  valid_until: string | null
  internal_notes: string | null
  client_notes: string | null
  clients: {
    full_name: string | null
  } | null
  itineraries: {
    trip_name: string | null
  } | null
}

// params is a Promise in a client page (Next 15+): reading params.id
// directly gave undefined, and the page asked for quote "undefined".
export default function EditB2CQuotePage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise)
  const supabase = createClient()
  const router = useRouter()
  const { t, amount, party: partyOf, priceLabel } = useQuoteWords()
  const dialog = useConfirmDialog()

  const [quote, setQuote] = useState<B2CQuote | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Form state
  const [numTravelers, setNumTravelers] = useState(2)
  const [tier, setTier] = useState('standard')
  const [currency, setCurrency] = useState('EUR')
  const [totalCost, setTotalCost] = useState(0)
  const [marginPercent, setMarginPercent] = useState(25)
  const [status, setStatus] = useState('draft')
  const [validUntil, setValidUntil] = useState('')
  const [internalNotes, setInternalNotes] = useState('')
  const [clientNotes, setClientNotes] = useState('')

  // Calculated values
  const [sellingPrice, setSellingPrice] = useState(0)
  const [pricePerPerson, setPricePerPerson] = useState(0)
  // Each child's price (lib/quotes/quote-travellers); pricePerPerson is then the adult's.
  const [childPrices, setChildPrices] = useState<unknown>(null)
  // The departure's seasonal premium as saved; the server reprices it from
  // the trip's start date on save.
  const [seasonPercent, setSeasonPercent] = useState(0)
  const [seasonName, setSeasonName] = useState<string | null>(null)
  const [seasonPremium, setSeasonPremium] = useState(0)
  // The quote's sale on the new price; the server checks the sale is still on.
  const [saleOff, setSaleOff] = useState(0)

  useEffect(() => {
    fetchQuote()
  }, [params.id])

  useEffect(() => {
    // Nothing the price is worked out from has changed: it stays as saved.
    if (quote && !b2cPriceInputsChanged(quote, { total_cost: totalCost, margin_percent: marginPercent, num_travelers: numTravelers, currency })) {
      setSellingPrice(Number(quote.selling_price))
      setPricePerPerson(Number(quote.price_per_person))
      setChildPrices(quote.child_prices)
      setSeasonPremium(Number(quote.season_premium ?? 0))
      setSaleOff(readQuoteSale(quote.sale)?.discount ?? 0)
      return
    }
    // The server's own calculation (lib/quotes/b2c-quote-price): the preview
    // shows the price that is saved, in the currency's units.
    const input = { totalCost, marginPercent, travelers: numTravelers, currency, seasonPercent }
    const sale = quote && !quoteSaleEnded(quote, utcToday()) ? readQuoteSale(quote.sale) : null
    const regular = quote && withoutSale(quote)
    const children = regular ? quoteChildren(regular) : []
    const family = regular && children.length
      ? repriceFamilyQuote({ selling_price: regular.selling_price, price_per_person: regular.price_per_person, children }, input)
      : null
    const price = family ?? priceB2cQuote(input)
    const off = sale && priceWithSale({
      ...price, child_prices: family?.child_prices ?? null, num_travelers: numTravelers, currency, total_cost: totalCost, season_percent: seasonPercent,
    }, { ...sale, currency: quote?.currency ?? null })
    const onSale = off && 'price' in off ? off : null
    setSaleOff(onSale?.discount ?? 0)
    setChildPrices(onSale ? onSale.price.child_prices : family?.child_prices ?? null)
    setSellingPrice(onSale?.price.selling_price ?? price.selling_price)
    setPricePerPerson(onSale?.price.price_per_person ?? price.price_per_person)
    setSeasonPremium(price.season_premium)
  }, [quote, totalCost, marginPercent, numTravelers, currency, seasonPercent])

  const fetchQuote = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('b2c_quotes')
        .select(`
          *,
          clients (
            full_name
          ),
          itineraries (
            trip_name
          )
        `)
        .eq('id', params.id)
        .single()

      if (error) throw error

      setQuote(data)

      // Populate form
      setNumTravelers(data.num_travelers)
      setTier(data.tier)
      setCurrency(data.currency)
      setTotalCost(data.total_cost)
      setMarginPercent(data.margin_percent)
      setSeasonPercent(Number(data.season_percent ?? 0))
      setSeasonName(data.season_name ?? null)
      setStatus(data.status)
      setValidUntil(data.valid_until || '')
      setInternalNotes(data.internal_notes || '')
      setClientNotes(data.client_notes || '')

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

      const send = (extra: Record<string, unknown> = {}) => fetch(`/api/quotes/b2c/${quote.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          num_travelers: numTravelers,
          tier,
          currency,
          total_cost: totalCost,
          margin_percent: marginPercent,
          status,
          valid_until: validUntil || null,
          internal_notes: internalNotes,
          client_notes: clientNotes,
          ...extra,
        }),
      })

      let response = await send()
      let data = await response.json()
      // The customer has this quote: its price changes only when staff say so.
      if (data.reason === 'sent') {
        if (!(await dialog.confirm({
          title: t('{number} was already sent', { number: data.number }),
          message: t('The customer will see the new price on the same link. To leave theirs as it is, cancel, open the trip in the Quote Builder and save it as a new quote.'),
          confirmText: t('Change their price'),
          variant: 'warning',
        }))) return
        response = await send({ update_sent: true })
        data = await response.json()
      }

      if (!response.ok) {
        throw new Error(t(data.error || 'Failed to update quote'))
      }

      // A sale that no longer applies to the new price.
      for (const w of (data.warnings ?? []) as string[]) showToast('warning', t(w))

      // Redirect to detail page
      router.push(`/quotes/b2c/${quote.id}`)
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
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-3" />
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
            href="/quotes?tab=b2c"
            className="block w-full px-4 py-2 bg-red-600 text-white rounded-lg font-medium text-center hover:bg-red-700"
          >
            {t('Back to Quotes')}
          </Link>
        </div>
      </div>
    )
  }

  if (!quote) return null

  const party = partyOf(quote)
  const priceRows = quotePriceRows({ num_travelers: numTravelers, price_per_person: pricePerPerson, child_prices: childPrices })
  const money = (v: number) => amount(v, currency) ?? ''

  return (
    <>
      <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <Link
                href={`/quotes/b2c/${quote.id}`}
                className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="text-sm font-medium">{t('Back to Quote')}</span>
              </Link>
              <h1 className="text-2xl font-semibold text-gray-900">{t('Edit quote {number}', { number: quote.quote_number })}</h1>
              <p className="text-sm text-gray-500 mt-1">
                {quote.clients?.full_name} • {quote.itineraries?.trip_name}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="max-w-4xl mx-auto px-4 py-6">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-red-800">{t('Error updating quote')}</p>
              <p className="text-xs text-red-600 mt-1">{t(error)}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Configuration */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">{t('Configuration')}</h2>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Number of Travelers')}
                </label>
                {party || quote.itinerary_id ? (
                  <>
                    <div className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 text-gray-700">{party || numTravelers}</div>
                    <p className="mt-1 text-xs text-gray-500">{t('To change who travels, open the trip in the Quote Builder: the vehicle and shared costs are priced again there.')}</p>
                  </>
                ) : <input
                  type="number"
                  min="1"
                  max="50"
                  value={numTravelers}
                  onChange={(e) => setNumTravelers(parseInt(e.target.value) || 1)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Service Tier')}
                </label>
                {/* The agency's own tiers (Settings → Vocabulary), not four fixed names. */}
                <VocabSelect kind="tier" value={tier} onChange={setTier} placeholder={null}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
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
            </div>
          </div>

          {/* Pricing */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">{t('Pricing')}</h2>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Total Cost')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={totalCost}
                  onChange={(e) => setTotalCost(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">{t('Base cost before margin')}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Margin (%)')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={MARGIN_MAX}
                  value={marginPercent}
                  onChange={(e) => setMarginPercent(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">{t('Profit margin percentage')}</p>
              </div>
            </div>

            {/* Calculated Values */}
            <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-blue-600 uppercase tracking-wide mb-1">{t('Selling Price')}</div>
                  <div className="text-2xl font-bold text-blue-700">
                    {money(sellingPrice)}
                  </div>
                </div>
                {priceRows ? (
                  <div className="space-y-1">
                    {priceRows.map((row, i) => (
                      <div key={i} className="flex items-baseline justify-between gap-3 text-blue-700">
                        <span className="text-sm">{priceLabel(row.label)}</span>
                        <span className="text-lg font-bold">{row.price === 0 ? t('Free') : money(row.price)}</span>
                      </div>
                    ))}
                  </div>
                ) : <div>
                  <div className="text-xs text-blue-600 uppercase tracking-wide mb-1">{t('Price Per Person')}</div>
                  <div className="text-2xl font-bold text-blue-700">
                    {money(pricePerPerson)}
                  </div>
                </div>}
                {seasonPremium > 0 && (
                  <div className="col-span-2 text-xs text-amber-800">
                    {t('Includes a seasonal premium of {percent}%', { percent: seasonPercent })}{seasonName ? ` (${seasonName})` : ''}: {money(seasonPremium)}
                  </div>
                )}
                {saleOff > 0 && (
                  <div className="col-span-2 text-xs text-green-800">
                    {t('Sale “{name}”: {amount} is already taken off.', { name: readQuoteSale(quote.sale)?.name ?? '', amount: money(saleOff) })}
                  </div>
                )}
              </div>
              <p className="text-xs text-blue-600 mt-3">
                {priceRows
                  ? t("A change of cost or margin moves every traveller's price by the same proportion")
                  : t('These values are calculated automatically based on cost and margin')}
              </p>
            </div>
          </div>

          {/* Status & Validity */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">{t('Status & Validity')}</h2>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Status')}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                >
                  <option value="draft">{t('Draft')}</option>
                  <option value="sent">{t('Sent')}</option>
                  <option value="viewed">{t('Viewed')}</option>
                  <option value="accepted">{t('Accepted')}</option>
                  <option value="rejected">{t('Rejected')}</option>
                  <option value="expired">{t('Expired')}</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Valid Until')}
                </label>
                <input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder={t('Notes for internal use only...')}
                />
                <p className="text-xs text-gray-500 mt-1">{t('Not visible to client')}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Client-Facing Notes')}
                </label>
                <textarea
                  value={clientNotes}
                  onChange={(e) => setClientNotes(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder={t('Notes that will be visible to the client...')}
                />
                <p className="text-xs text-gray-500 mt-1">{t('Will appear in quote and emails')}</p>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3">
            <Link
              href={`/quotes/b2c/${quote.id}`}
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
    </>
  )
}
