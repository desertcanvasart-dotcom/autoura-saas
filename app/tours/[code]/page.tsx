'use client'

// ============================================
// TOUR DETAIL PAGE WITH DYNAMIC PRICING
// File: app/tours/[code]/page.tsx
// ============================================

import { useEffect, useState } from 'react'
import { useVocabulary } from '@/components/vocabulary'
import { useTourWords } from '@/components/tours/useTourWords'
import { getCurrencySymbol } from '@/lib/currency'
import { msg } from '@/lib/i18n/core'
import { DayBandBlock, groupByDay } from '@/components/pricing/DayBand'
import { sortByItineraryFlow } from '@/lib/pricing/breakdown-order'
import { shiftDateISO, todayLocal } from '@/lib/today'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Calendar,
  Users,
  Tag,
  Check,
  X,
  Plus,
  Star,
  Globe,
  Loader2,
  ChevronDown,
  ChevronUp,
  Phone,
  Mail,
  ExternalLink,
  Calculator,
  TrendingUp,
  AlertCircle,
  Wallet,
  Gem,
  Sparkles,
  Crown,
  Lock,
  Car,
  UserRound,
  Ticket,
  UtensilsCrossed,
  Hotel,
  Ship,
  Plane,
  ClipboardList,
  Coffee,
  Moon,
  type LucideIcon
} from 'lucide-react'

interface TourDetail {
  // Null until a pricing variation (tier + private/shared) exists for this
  // tour. The programme itself lives on the template and is always shown.
  variation_id: string | null
  template_name: string
  template_code: string
  category_name: string
  destination_name: string
  duration_days: number
  duration_nights: number
  short_description: string
  long_description: string
  highlights: string[]
  variation_name: string | null
  variation_code: string | null
  tier: string | null
  group_type: string | null
  min_pax: number | null
  max_pax: number | null
  inclusions: string[]
  exclusions: string[]
  optional_extras: string[]
  guide_type: string
  guide_languages: string[]
  vehicle_type: string
  daily_itinerary: Array<{
    day_number: number
    day_title: string
    day_description: string
    city: string
    overnight_city: string
    breakfast_included: boolean
    lunch_included: boolean
    dinner_included: boolean
  }>
}

interface PricingResult {
  variation_id: string
  variation_name: string
  template_name: string
  num_pax: number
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
  }>
  optional_services: Array<{
    service_id: string
    service_name: string
    service_category: string
    line_total: number
  }>
  subtotal_cost: number
  optional_total: number
  total_cost: number
  margin_percent: number
  margin_amount: number
  selling_price: number
  price_per_person: number
  currency: string
}

export default function TourDetailPage() {
  const params = useParams()
  const { t, tn, keyWord, whole, season, english } = useTourWords()
  const { labelFor: tierLabel } = useVocabulary('tier')
  const [tour, setTour] = useState<TourDetail | null>(null)
  const [operator, setOperator] = useState<{ company_name?: string; contact_email?: string; company_phone?: string; company_website?: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedDays, setExpandedDays] = useState<number[]>([1])
  
  // Pricing state
  const [selectedPax, setSelectedPax] = useState(2)
  // Two weeks from the visitor's own today: through UTC it was 13 days ahead
  // on mornings east of UTC.
  const [travelDate, setTravelDate] = useState(() => shiftDateISO(todayLocal(), 14))
  const [isEurPassport, setIsEurPassport] = useState(true)
  const [pricing, setPricing] = useState<PricingResult | null>(null)
  // The price's own currency: € was printed whatever it was priced in.
  const currency = (pricing as { currency?: string } | null)?.currency || 'EUR'
  const sym = getCurrencySymbol(currency)
  const [pricingLoading, setPricingLoading] = useState(false)
  const [pricingError, setPricingError] = useState<string | null>(null)
  const [showBreakdown, setShowBreakdown] = useState(false)

  useEffect(() => {
    if (params.code) {
      fetchTourDetail(params.code as string)
    }
  }, [params.code])

  // Calculate price when tour loads or params change
  useEffect(() => {
    if (tour?.variation_id) {
      calculatePrice()
    }
  }, [tour?.variation_id, selectedPax, travelDate, isEurPassport])

  const fetchTourDetail = async (code: string) => {
    try {
      const response = await fetch(`/api/tours/${code}`)
      const data = await response.json()

      if (data.success) {
        setTour(data.data)
        setOperator(data.operator || null)
      } else {
        setError(msg('Tour not found'))
      }
    } catch (err) {
      setError(msg('Error loading tour details'))
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const calculatePrice = async () => {
    if (!tour?.variation_id) return
    
    setPricingLoading(true)
    setPricingError(null)
    
    try {
      const response = await fetch('/api/b2b/calculate-price', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variation_id: tour.variation_id,
          num_pax: selectedPax,
          travel_date: travelDate,
          is_eur_passport: isEurPassport,
          margin_percent: 0, // Show net price to customers, margin handled elsewhere
          include_optionals: false
        })
      })
      
      const data = await response.json()
      
      if (data.success) {
        setPricing(data.data)
      } else {
        setPricingError(data.error || msg('Failed to calculate price'))
      }
    } catch (err) {
      setPricingError(msg('Error calculating price'))
      console.error(err)
    } finally {
      setPricingLoading(false)
    }
  }

  const toggleDay = (dayNumber: number) => {
    setExpandedDays(prev => 
      prev.includes(dayNumber) 
        ? prev.filter(d => d !== dayNumber)
        : [...prev, dayNumber]
    )
  }

  const getTierStyle = (tier: string) => {
    const styles: Record<string, { bg: string; text: string; icon: LucideIcon }> = {
      budget: { bg: 'bg-primary-50 border-primary-200', text: 'text-primary-700', icon: Wallet },
      standard: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-700', icon: Gem },
      deluxe: { bg: 'bg-primary-50 border-primary-200', text: 'text-primary-700', icon: Sparkles },
      luxury: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', icon: Crown }
    }
    return styles[tier] || styles.standard
  }

  const getGroupTypeStyle = (type: string) => {
    return type === 'private' 
      ? { bg: 'bg-slate-50 border-slate-200', text: 'text-slate-700', icon: Lock, label: t('Private') }
      : { bg: 'bg-primary-50 border-primary-200', text: 'text-primary-700', icon: Users, label: t('Shared') }
  }

  const getSeasonBadge = (season: string) => {
    const styles: Record<string, string> = {
      low: 'bg-green-100 text-green-700',
      high: 'bg-amber-100 text-amber-700',
      peak: 'bg-red-100 text-red-700'
    }
    return styles[season] || 'bg-gray-100 text-gray-700'
  }

  const getCategoryIcon = (category: string) => {
    const icons: Record<string, LucideIcon> = {
      transportation: Car,
      guide: UserRound,
      activity: Ticket,
      meal: UtensilsCrossed,
      accommodation: Hotel,
      cruise: Ship,
      entrance: Ticket,
      transfer: Plane
    }
    const Icon = icons[category] || ClipboardList
    return <Icon className="w-4 h-4 text-gray-500" />
  }

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <Loader2 className="w-8 h-8 text-primary-500 animate-spin mx-auto mb-3" />
            <p className="text-gray-500 text-sm">{t('Loading tour details...')}</p>
          </div>
        </div>
      </div>
    )
  }

  if (error || !tour) {
    return (
      <div className="p-6">
        <Link 
          href="/tours" 
          className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t('Back to Tours')}</span>
        </Link>
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md">
          <p className="text-sm font-medium text-red-800 mb-1">{t('Tour Not Found')}</p>
          <p className="text-sm text-red-600">{error ? t(error) : null}</p>
        </div>
      </div>
    )
  }

  const tierStyle = getTierStyle(tour.tier ?? '')
  const groupStyle = getGroupTypeStyle(tour.group_type ?? '')

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link 
            href="/tours" 
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="h-5 w-5 text-gray-600" />
          </Link>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{tour.template_name}</h1>
            <p className="text-sm text-gray-500">{tour.destination_name} • {tn(tour.duration_days, { one: '{count} day', other: '{count} days' })}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {tour.tier && (
            <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border ${tierStyle.bg} ${tierStyle.text}`}>
              <tierStyle.icon className="w-3.5 h-3.5" /> {english ? tour.tier.charAt(0).toUpperCase() + tour.tier.slice(1) : t(tierLabel(tour.tier))}
            </span>
          )}
          {tour.group_type && (
            <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border ${groupStyle.bg} ${groupStyle.text}`}>
              <groupStyle.icon className="w-3.5 h-3.5" /> {groupStyle.label}
            </span>
          )}
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Calendar className="h-4 w-4 text-primary-500" />
            <span className="w-1.5 h-1.5 rounded-full bg-primary-500"></span>
          </div>
          <p className="text-xs text-gray-500 mb-1">{t('Duration')}</p>
          <p className="text-lg font-semibold text-gray-900">
            {tour.duration_nights > 0
              ? t('{days}D/{nights}N', { days: tour.duration_days, nights: tour.duration_nights })
              : t('{days}D', { days: tour.duration_days })}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Users className="h-4 w-4 text-primary-500" />
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
          </div>
          <p className="text-xs text-gray-500 mb-1">{t('Group Size')}</p>
          <p className="text-lg font-semibold text-gray-900">
            {tour.min_pax != null && tour.max_pax != null
              ? t('{min}-{max} pax', { min: tour.min_pax, max: tour.max_pax })
              : <span className="text-sm font-normal text-gray-400">{t('not set')}</span>}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Tag className="h-4 w-4 text-primary-500" />
            <span className="w-1.5 h-1.5 rounded-full bg-primary-500"></span>
          </div>
          <p className="text-xs text-gray-500 mb-1">{t('Category', undefined, 'tour')}</p>
          <p className="text-lg font-semibold text-gray-900 truncate">{tour.category_name || t('Uncategorized')}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Globe className="h-4 w-4 text-primary-500" />
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
          </div>
          <p className="text-xs text-gray-500 mb-1">{t('Languages')}</p>
          <p className="text-lg font-semibold text-gray-900 truncate">
            {tour.guide_languages?.length > 0 ? tour.guide_languages.join(', ') : t('English, Arabic')}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-primary-500">{sym}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
          </div>
          <p className="text-xs text-gray-500 mb-1">{t('From')}</p>
          <p className="text-lg font-semibold text-primary-500">
            {pricingLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : pricing ? (
              whole(pricing.price_per_person, currency)
            ) : (
              '—'
            )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Description */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">{t('About This Tour')}</h2>
            <p className="text-gray-600 text-sm leading-relaxed">
              {tour.long_description || tour.short_description}
            </p>
            
            {tour.highlights && tour.highlights.length > 0 && (
              <div className="mt-6 pt-6 border-t border-gray-100">
                <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <Star className="h-4 w-4 text-amber-500" />
                  {t('Highlights')}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {tour.highlights.map((highlight, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-primary-500 mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-gray-600">{highlight}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Daily Itinerary */}
          {tour.daily_itinerary && tour.daily_itinerary.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary-500" />
                {t('Daily Itinerary')}
              </h2>
              <div className="space-y-3">
                {tour.daily_itinerary.map((day) => (
                  <div 
                    key={day.day_number} 
                    className="border border-gray-200 rounded-lg overflow-hidden"
                  >
                    <button
                      onClick={() => toggleDay(day.day_number)}
                      className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary-500/10 rounded-lg flex items-center justify-center">
                          <span className="text-sm font-bold text-primary-500">{day.day_number}</span>
                        </div>
                        <div className="text-left">
                          <p className="text-sm font-medium text-gray-900">{day.day_title}</p>
                          <p className="text-xs text-gray-500">{day.city}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="hidden sm:flex items-center gap-2 text-xs text-gray-400">
                          {day.breakfast_included && <Coffee className="w-3.5 h-3.5" />}
                          {day.lunch_included && <UtensilsCrossed className="w-3.5 h-3.5" />}
                          {day.dinner_included && <Moon className="w-3.5 h-3.5" />}
                        </div>
                        {expandedDays.includes(day.day_number) ? (
                          <ChevronUp className="h-4 w-4 text-gray-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-gray-400" />
                        )}
                      </div>
                    </button>
                    {expandedDays.includes(day.day_number) && (
                      <div className="px-4 pb-4 pt-0">
                        <div className="pl-13 ml-[52px] border-l-2 border-primary-500/20 pl-4">
                          <p className="text-sm text-gray-600">{day.day_description}</p>
                          <div className="flex flex-wrap items-center gap-3 mt-3 text-xs">
                            {day.breakfast_included && (
                              <span className="inline-flex items-center gap-1 px-2 py-1 bg-amber-50 text-amber-700 rounded"><Coffee className="w-3.5 h-3.5" /> {t('Breakfast')}</span>
                            )}
                            {day.lunch_included && (
                              <span className="inline-flex items-center gap-1 px-2 py-1 bg-amber-50 text-amber-700 rounded"><UtensilsCrossed className="w-3.5 h-3.5" /> {t('Lunch')}</span>
                            )}
                            {day.dinner_included && (
                              <span className="inline-flex items-center gap-1 px-2 py-1 bg-primary-50 text-primary-700 rounded"><Moon className="w-3.5 h-3.5" /> {t('Dinner')}</span>
                            )}
                            {day.overnight_city && (
                              <span className="inline-flex items-center gap-1 px-2 py-1 bg-slate-50 text-slate-700 rounded"><Hotel className="w-3.5 h-3.5" /> {day.overnight_city}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Inclusions & Exclusions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {tour.inclusions && tour.inclusions.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <h3 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center">
                    <Check className="h-3.5 w-3.5 text-green-600" />
                  </div>
                  {t("What's Included")}
                </h3>
                <ul className="space-y-2">
                  {tour.inclusions.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm text-gray-600">
                      <Check className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {tour.exclusions && tour.exclusions.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <h3 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <div className="w-6 h-6 bg-red-100 rounded-full flex items-center justify-center">
                    <X className="h-3.5 w-3.5 text-red-600" />
                  </div>
                  {t('Not Included')}
                </h3>
                <ul className="space-y-2">
                  {tour.exclusions.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm text-gray-600">
                      <X className="h-4 w-4 text-red-400 mt-0.5 flex-shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Optional Extras */}
          {tour.optional_extras && tour.optional_extras.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <div className="w-6 h-6 bg-primary-500/10 rounded-full flex items-center justify-center">
                  <Plus className="h-3.5 w-3.5 text-primary-500" />
                </div>
                {t('Optional Extras')}
              </h3>
              <ul className="space-y-2">
                {tour.optional_extras.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm text-gray-600">
                    <Plus className="h-4 w-4 text-primary-500 mt-0.5 flex-shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Sidebar - Dynamic Pricing Calculator */}
        <div className="space-y-6 sticky top-6">
          {/* Pricing is a VARIATION's job — a tier and private/shared decide
              what the tour costs. A programme with none is still a tour: it
              shows its days and says what is missing, instead of refusing to
              open (which is what it did for 43 of 44 tours on 2026-09-18). */}
          {!tour.variation_id ? (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-6">
              <h3 className="text-sm font-semibold text-amber-900 mb-2 flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                {t('No price yet')}
              </h3>
              <p className="text-sm text-amber-800">
                {t('This programme has no pricing variation, so there is nothing to price against — a variation is a tier (standard, deluxe…) and whether the tour runs private or shared.')}
              </p>
              <Link
                href="/tours/manage"
                className="inline-block mt-3 px-3 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700"
              >
                {t('Add one in Tour Manager')}
              </Link>
            </div>
          ) : (
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Calculator className="h-5 w-5 text-primary-500" />
              {t('Calculate Your Price')}
            </h3>
            
            {/* Number of Travelers */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('Number of Travelers')}
              </label>
              <select
                value={selectedPax}
                onChange={(e) => setSelectedPax(Number(e.target.value))}
                className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none bg-white"
              >
                {/* The variation's ceiling when it states one; otherwise a
                    plain picker range, which claims nothing about the tour. */}
                {Array.from({ length: tour.max_pax ?? 20 }, (_, i) => i + 1).map(num => (
                  <option key={num} value={num}>
                    {tn(num, { one: '{count} person', other: '{count} people' })}
                  </option>
                ))}
              </select>
            </div>

            {/* Travel Date */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('Travel Date')}
              </label>
              <input
                type="date"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                min={todayLocal()}
                className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none"
              />
            </div>

            {/* Passport Type */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('Passport Type')}
              </label>
              <select
                value={isEurPassport ? 'eur' : 'non-eur'}
                onChange={(e) => setIsEurPassport(e.target.value === 'eur')}
                className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-lg focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none bg-white"
              >
                <option value="eur">{t('European Passport')}</option>
                <option value="non-eur">{t('Non-European Passport')}</option>
              </select>
              <p className="text-xs text-gray-500 mt-1">{t('Affects entrance fees at some sites')}</p>
            </div>

            {/* Pricing Result */}
            {pricingLoading ? (
              <div className="bg-gray-50 border border-gray-200 p-4 rounded-lg mb-4 flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-primary-500 mr-2" />
                <span className="text-sm text-gray-600">{t('Calculating...')}</span>
              </div>
            ) : pricingError ? (
              <div className="bg-red-50 border border-red-200 p-4 rounded-lg mb-4">
                <div className="flex items-center gap-2 text-red-700 text-sm">
                  <AlertCircle className="w-4 h-4" />
                  {t(pricingError)}
                </div>
              </div>
            ) : pricing ? (
              <>
                <div className="bg-primary-500/5 border border-primary-500/20 p-4 rounded-lg mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs text-gray-500">{t('Price per person')}</p>
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${getSeasonBadge(pricing.season)}`}>
                      {season(pricing.season)}
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-primary-500">
                    {whole(pricing.price_per_person, currency)}
                  </p>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-primary-500/20">
                    <span className="text-sm text-gray-600">{tn(selectedPax, { one: 'Total for {count} person', other: 'Total for {count} people' })}</span>
                    <span className="text-lg font-semibold text-gray-900">{whole(pricing.selling_price, currency)}</span>
                  </div>
                </div>

                {/* Toggle Breakdown */}
                <button
                  onClick={() => setShowBreakdown(!showBreakdown)}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg mb-4"
                >
                  <span className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" />
                    {t('View Price Breakdown')}
                  </span>
                  {showBreakdown ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {/* Price Breakdown */}
                {showBreakdown && pricing.services.length > 0 && (
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
                    <h4 className="text-xs font-semibold text-gray-700 mb-3 uppercase tracking-wide">{t('Services Included')}</h4>
                    {/* Each day its own band, in the order the day runs — the
                        same rule the engine and the calculator use. */}
                    <div className="space-y-3">
                      {groupByDay(
                        sortByItineraryFlow(pricing.services, s => ({
                          id: (s as { service_id?: string }).service_id ?? '',
                          category: s.service_category,
                          dayNumber: (s as { day_number?: number | null }).day_number ?? null,
                        })),
                        s => (s as { day_number?: number | null }).day_number ?? null
                      ).map(group => (
                        <DayBandBlock key={group.day ?? 'whole-trip'} day={group.day}>
                          {group.lines.map((service, idx) => (
                            <div key={idx} className="flex items-center justify-between text-sm">
                              <span className="flex items-center gap-2 text-gray-600">
                                <span>{getCategoryIcon(service.service_category)}</span>
                                <span className="truncate max-w-[180px]">{service.service_name}</span>
                              </span>
                              {(service as { unpriced?: boolean }).unpriced ? (
                                <span className="text-red-600 font-medium">{t('No rate')}</span>
                              ) : (
                                <span className="text-gray-900 font-medium">{whole(service.line_total, currency)}</span>
                              )}
                            </div>
                          ))}
                        </DayBandBlock>
                      ))}
                    </div>
                    <div className="mt-3 pt-3 border-t border-gray-200 flex justify-between text-sm font-medium">
                      <span className="text-gray-700">{t('Subtotal')}</span>
                      <span className="text-gray-900">{whole(pricing.subtotal_cost, currency)}</span>
                    </div>
                  </div>
                )}

                {/* Optional Services */}
                {showBreakdown && pricing.optional_services && pricing.optional_services.length > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
                    <h4 className="text-xs font-semibold text-amber-700 mb-3 uppercase tracking-wide">{t('Available Add-ons')}</h4>
                    <div className="space-y-2">
                      {pricing.optional_services.map((service, idx) => (
                        <div key={idx} className="flex items-center justify-between text-sm">
                          <span className="text-amber-800">{service.service_name}</span>
                          <span className="text-amber-900 font-medium">+{whole(service.line_total, currency)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="bg-gray-50 border border-gray-200 p-4 rounded-lg mb-4 text-center">
                <p className="text-sm text-gray-500">{t('Select options above to calculate price')}</p>
              </div>
            )}

            <p className="text-xs text-gray-400 text-center mt-3">
              {t('Prices calculated dynamically based on current rates')}
            </p>
          </div>

          )}

          {/* Tour Info */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('Tour Information')}</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">{t('Code')}</span>
                <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">{tour.variation_code || tour.template_code}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">{t('Category', undefined, 'tour')}</span>
                <span className="text-gray-900">{tour.category_name || t('Uncategorized')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">{t('Duration')}</span>
                <span className="text-gray-900">
                  {tn(tour.duration_days, { one: '{count} day', other: '{count} days' })}
                  {tour.duration_nights > 0 && ` / ${tn(tour.duration_nights, { one: '{count} night', other: '{count} nights' })}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">{t('Type')}</span>
                <span className="text-gray-900">
                  {tour.group_type === 'private' ? (
                    <span className="inline-flex items-center gap-1"><Lock className="w-4 h-4 text-gray-500" /> {t('Private')}</span>
                  ) : tour.group_type === 'shared' ? (
                    <span className="inline-flex items-center gap-1"><Users className="w-4 h-4 text-gray-500" /> {t('Shared')}</span>
                  ) : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">{t('Guide')}</span>
                <span className="text-gray-900 capitalize">{tour.guide_type ? keyWord(tour.guide_type, tour.guide_type.replace('_', ' ')) : t('Specialist')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">{t('Languages')}</span>
                <span className="text-gray-900">{tour.guide_languages?.join(', ') || t('English, Arabic')}</span>
              </div>
            </div>
          </div>

          {/* Contact Card */}
          <div className="bg-primary-500/5 border border-primary-500/20 rounded-lg p-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-2">{t('Need Help?')}</h3>
            <p className="text-xs text-gray-500 mb-4">
              {t('Contact us for custom arrangements or questions')}
            </p>
            {/* The OPERATOR who owns this tour — this block hardcoded one
                company's contact details on every tenant's public tour pages. */}
            <div className="space-y-2 text-sm">
              {operator?.contact_email && (
                <a href={`mailto:${operator.contact_email}`} className="flex items-center gap-2 text-gray-600 hover:text-primary-500">
                  <Mail className="h-4 w-4" />
                  {operator.contact_email}
                </a>
              )}
              {operator?.company_phone && (
                <a href={`tel:${operator.company_phone.replace(/\s+/g, '')}`} className="flex items-center gap-2 text-gray-600 hover:text-primary-500">
                  <Phone className="h-4 w-4" />
                  {operator.company_phone}
                </a>
              )}
              {operator?.company_website && (
                <a href={operator.company_website.startsWith('http') ? operator.company_website : `https://${operator.company_website}`} target="_blank" className="flex items-center gap-2 text-gray-600 hover:text-primary-500">
                  <ExternalLink className="h-4 w-4" />
                  {operator.company_website}
                </a>
              )}
              {!operator?.contact_email && !operator?.company_phone && !operator?.company_website && (
                <p className="text-xs text-gray-400">{t('Contact details coming soon.')}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}