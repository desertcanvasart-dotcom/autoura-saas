'use client'

import { useEffect, useState } from 'react'
import {
  TrendingUp,
  Users,
  DollarSign,
  Calendar,
  MapPin,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Clock,
  Target,
  Zap,
  UserPlus,
  AlertCircle,
  TrendingDown,
  ArrowRight,
  Lightbulb,
  Sparkles
} from 'lucide-react'
import { 
  LineChart, 
  Line, 
  BarChart, 
  Bar, 
  PieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts'
import Link from 'next/link'
import { getCurrencySymbol } from '@/lib/currency'
import ReplyTimes from './ReplyTimes'
import SalesFunnel from './SalesFunnel'
import FollowUps from './FollowUps'

interface AnalyticsData {
  revenue: {
    total: number
    growth: number
    monthlyData: { month: string; revenue: number }[]
    forecast?: {
      month: string
      revenue: number
      isForecasted: boolean
      confidenceLow: number
      confidenceHigh: number
    }[]
    forecastSummary?: {
      nextPeriod: number
      confidence: number
      trend: 'up' | 'down' | 'stable'
    }
  }
  bookings: {
    total: number
    confirmed: number
    pending: number
    cancelled: number
    completed?: number
  }
  clients: {
    total: number
    new: number
    returning: number
  }
  destinations: {
    name: string
    bookings: number
    revenue: number
  }[]
  conversionRate: number
  avgDealSize: number
  /** What currency the money above is in, and how exact the conversion was. */
  currency?: {
    reporting_currency: string
    fx: {
      same_currency: number
      historical: number
      live: number
      unconverted: number
      all_historical: boolean
    }
    complete: boolean
    excluded_trips: number
    holes: Array<{ reference: string; message: string }>
    fx_history_available: boolean
  }
  /** Figures the API could not read — shown as such, not as real zeros. */
  degraded?: string[]
  pipeline?: {
    leads: number
    followups: number
    pending: number
    cancelled: number
    confirmed: number
    completed: number
  }
}

// Helper function to format numbers
const formatNumber = (num: number, decimals: number = 2): string => {
  return Number(num).toFixed(decimals)
}

// The symbol must follow the currency the API actually reported in. Printing
// an EGP total behind a € sign is a wrong number that looks plausible.
const formatMoney = (num: number, currency: string): string => {
  const symbol = getCurrencySymbol(currency)
  return `${symbol}${Number(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const formatPercent = (num: number): string => {
  return `${Number(num).toFixed(1)}%`
}

// Empty state data - all zeros
const emptyData: AnalyticsData = {
  revenue: {
    total: 0,
    growth: 0,
    monthlyData: [
      { month: 'Week 1', revenue: 0 },
      { month: 'Week 2', revenue: 0 },
      { month: 'Week 3', revenue: 0 },
      { month: 'Week 4', revenue: 0 }
    ],
    forecast: [],
    forecastSummary: {
      nextPeriod: 0,
      confidence: 0,
      trend: 'stable'
    }
  },
  bookings: {
    total: 0,
    confirmed: 0,
    pending: 0,
    cancelled: 0,
    completed: 0
  },
  clients: {
    total: 0,
    new: 0,
    returning: 0
  },
  destinations: [],
  conversionRate: 0,
  avgDealSize: 0,
  pipeline: {
    leads: 0,
    followups: 0,
    pending: 0,
    cancelled: 0,
    confirmed: 0,
    completed: 0
  }
}

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true)
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | '1y'>('30d')
  const [destinationFilter, setDestinationFilter] = useState<string>('all')
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    fetchAnalytics()
  }, [timeRange])

  const fetchAnalytics = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/analytics?range=${timeRange}`)
      const data = await response.json()
      
      if (data.success && data.data) {
        setAnalytics(data.data)
        setLoadError(null)
      } else {
        // A failure is not "no data yet": say so instead of showing zeros.
        setAnalytics(emptyData)
        setLoadError(data?.error || 'Analytics could not be loaded')
      }
    } catch (error) {
      console.error('Error fetching analytics:', error)
      setAnalytics(emptyData)
      setLoadError('Analytics could not be loaded')
    } finally {
      setLoading(false)
    }
  }

  // Use analytics data or empty data (never mock data)
  const displayData = analytics || emptyData

  // Every money figure below is stated in the currency the API consolidated
  // into, so the symbol comes from the same place as the numbers.
  const reportingCurrency = displayData.currency?.reporting_currency || 'EUR'
  const formatCurrency = (num: number): string => formatMoney(num, reportingCurrency)
  const fxNotice = displayData.currency

  // Color system
  const COLORS = {
    revenue: '#10B981', // Green
    clients: '#3B82F6', // Blue
    bookings: '#8B5CF6', // Purple
    conversion: '#F59E0B', // Orange
    confirmed: '#10B981',
    pending: '#F59E0B',
    cancelled: '#EF4444',
    leads: '#94a3b8',
    followups: '#3B82F6',
    completed: '#8B5CF6'
  }

  const PIE_COLORS = [COLORS.confirmed, COLORS.pending, COLORS.cancelled, COLORS.completed]

  // Safe percentage calculation
  const safePercent = (value: number, total: number): number => {
    if (total === 0) return 0
    return Math.round((value / total) * 100)
  }

  // Calculate insights
  const getInsights = () => {
    const revenueData = displayData.revenue.monthlyData
    const hasRevenue = revenueData.some(d => d.revenue > 0)
    
    if (!hasRevenue) {
      return {
        revenueInsight: 'No revenue data available yet. Start adding confirmed bookings!',
        bookingInsight: 'Start adding bookings to see insights.',
        conversionInsight: 'Conversion data will appear once you have bookings.'
      }
    }
    
    const maxRevenue = Math.max(...revenueData.map(d => d.revenue))
    const maxRevenueWeek = revenueData.find(d => d.revenue === maxRevenue)
    
    const pendingPercentage = safePercent(displayData.bookings.pending, displayData.bookings.total)
    
    return {
      revenueInsight: maxRevenue > 0 
        ? `Your busiest period was ${maxRevenueWeek?.month} with ${formatCurrency(maxRevenue)} in revenue.`
        : 'No revenue data available yet.',
      bookingInsight: displayData.bookings.total > 0
        ? `${pendingPercentage}% of active bookings are still pending — consider follow-ups.`
        : 'No bookings recorded yet.',
      conversionInsight: displayData.conversionRate > 30 
        ? 'Strong conversion rate! Your sales process is working well.' 
        : displayData.conversionRate > 0
          ? 'Conversion rate needs attention. Review your sales funnel.'
          : 'Add bookings to see conversion insights.'
    }
  }

  const insights = getInsights()

  // Filter destinations
  const filteredDestinations = destinationFilter === 'all' 
    ? displayData.destinations 
    : displayData.destinations.filter(d => d.name === destinationFilter)

  // Pipeline data from API (not hardcoded!)
  const pipelineData = displayData.pipeline || {
    leads: 0,
    followups: 0,
    pending: displayData.bookings.pending,
    cancelled: displayData.bookings.cancelled,
    confirmed: displayData.bookings.confirmed,
    completed: displayData.bookings.completed || 0
  }

  // Pipeline stages configuration
  const pipelineStages = [
    { key: 'leads', label: 'Leads', color: COLORS.leads },
    { key: 'followups', label: 'Follow-ups', color: COLORS.followups },
    { key: 'pending', label: 'Pending', color: COLORS.pending },
    { key: 'cancelled', label: 'Cancelled', color: COLORS.cancelled },
    { key: 'confirmed', label: 'Confirmed', color: COLORS.confirmed },
    { key: 'completed', label: 'Completed', color: COLORS.completed }
  ]

  // Calculate returning rate safely
  const returningRate = displayData.clients.total > 0 
    ? safePercent(displayData.clients.returning, displayData.clients.total)
    : 0

  // Check if we have any data at all
  const hasAnyData = displayData.bookings.total > 0 || 
                     displayData.clients.total > 0 || 
                     displayData.revenue.total > 0 ||
                     (pipelineData.leads > 0) ||
                     (pipelineData.followups > 0)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading analytics...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 lg:p-6 space-y-4">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Analytics Dashboard</h1>
          <p className="text-sm text-gray-600 mt-1">Business performance and insights</p>
        </div>
        
        {/* Time Range Filter */}
        <div className="flex gap-2">
          {(['7d', '30d', '90d', '1y'] as const).map((range) => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                timeRange === range
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {range === '7d' && 'Last 7 Days'}
              {range === '30d' && 'Last 30 Days'}
              {range === '90d' && 'Last 90 Days'}
              {range === '1y' && 'Last Year'}
            </button>
          ))}
        </div>
      </div>

      {/* Provenance — which figures are exact, and which are not */}
      {fxNotice && (fxNotice.fx.live > 0 || !fxNotice.complete) && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-amber-900">
            <p className="font-medium">
              Revenue is consolidated in {fxNotice.reporting_currency} and is not fully exact.
            </p>
            <ul className="list-disc list-inside space-y-0.5 text-xs text-amber-800 mt-1">
              {fxNotice.fx.live > 0 && (
                <li>
                  {fxNotice.fx.live} trip{fxNotice.fx.live > 1 ? 's were' : ' was'} converted at today&apos;s
                  exchange rate — no rate was on file for their date.
                  {!fxNotice.fx_history_available &&
                    ' Rate history starts building from the next exchange-rate refresh.'}
                </li>
              )}
              {fxNotice.excluded_trips > 0 && (
                <li>
                  {fxNotice.excluded_trips} trip{fxNotice.excluded_trips > 1 ? 's are' : ' is'} excluded from
                  revenue — no exchange rate is available for them.
                </li>
              )}
            </ul>
          </div>
        </div>
      )}

      {loadError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-red-800">Analytics could not be loaded</h3>
            <p className="text-sm text-red-700 mt-1">{loadError}. The figures below are not your numbers.</p>
          </div>
          <button onClick={fetchAnalytics} className="text-xs font-medium text-red-700 hover:underline">Retry</button>
        </div>
      )}
      {!loadError && (displayData.degraded?.length ?? 0) > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-800">
            Some figures could not be loaded ({displayData.degraded!.join(', ')}) and read lower than they are. Refresh to try again.
          </p>
        </div>
      )}

      {/* Empty State Banner - shown when no data */}
      {!loadError && !hasAnyData && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-amber-800">No data yet</h3>
            <p className="text-sm text-amber-700 mt-1">
              Start by adding clients and creating itineraries. Your analytics will populate automatically.
            </p>
            <div className="flex gap-2 mt-3">
              <Link 
                href="/clients"
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-amber-100 text-amber-800 rounded-lg hover:bg-amber-200 transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add Client
              </Link>
              <Link 
                href="/itineraries"
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-amber-100 text-amber-800 rounded-lg hover:bg-amber-200 transition-colors"
              >
                <Calendar className="w-3.5 h-3.5" />
                Create Itinerary
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Revenue Forecast Summary Card */}
      {displayData.revenue.forecastSummary && displayData.revenue.forecastSummary.nextPeriod > 0 && (
        <div className="bg-gradient-to-r from-blue-50 to-primary-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-5 h-5 text-blue-600" />
                <h3 className="text-sm font-semibold text-gray-900">Revenue Forecast</h3>
              </div>
              <div className="space-y-2">
                <div>
                  <p className="text-xs text-gray-600">Next Period Projection</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatCurrency(displayData.revenue.forecastSummary.nextPeriod)}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <div>
                    <span className="text-gray-600">Confidence: </span>
                    <span className="font-semibold text-gray-900">
                      {displayData.revenue.forecastSummary.confidence}%
                    </span>
                  </div>
                  <div>
                    <span className={`px-2 py-0.5 rounded-full font-medium ${
                      displayData.revenue.forecastSummary.trend === 'up'
                        ? 'bg-green-100 text-green-700'
                        : displayData.revenue.forecastSummary.trend === 'down'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-gray-100 text-gray-700'
                    }`}>
                      {displayData.revenue.forecastSummary.trend === 'up' && '↗ Upward'}
                      {displayData.revenue.forecastSummary.trend === 'down' && '↘ Downward'}
                      {displayData.revenue.forecastSummary.trend === 'stable' && '→ Stable'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <Target className="w-8 h-8 text-blue-400 opacity-50" />
          </div>
        </div>
      )}

      {/* Key Metrics Cards with Sparklines */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Revenue - Green tint */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 relative overflow-hidden">
          {/* Subtle green background gradient */}
          <div className="absolute inset-0 bg-gradient-to-br from-green-50/50 to-transparent pointer-events-none" />
          
          <div className="relative">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-gray-400" />
                <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: COLORS.revenue }} />
              </div>
              {displayData.revenue.total > 0 && (
                displayData.revenue.growth >= 0 ? (
                  <span className="flex items-center text-xs font-medium" style={{ color: COLORS.revenue }}>
                    <ArrowUpRight className="w-3 h-3 mr-1" />
                    {formatNumber(displayData.revenue.growth, 1)}%
                  </span>
                ) : (
                  <span className="flex items-center text-red-500 text-xs font-medium">
                    <ArrowDownRight className="w-3 h-3 mr-1" />
                    {formatNumber(Math.abs(displayData.revenue.growth), 1)}%
                  </span>
                )
              )}
            </div>
            <h3 className="text-xs text-gray-600 font-medium mb-1">Total Revenue</h3>
            <p className="text-3xl font-bold text-gray-900">
              {formatCurrency(displayData.revenue.total)}
            </p>
            <p className="text-xs text-gray-500 mt-1 mb-2">vs. previous period</p>
            
            {/* Mini Sparkline */}
            <div className="h-8 mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={displayData.revenue.monthlyData.slice(-5)}>
                  <Line 
                    type="monotone" 
                    dataKey="revenue" 
                    stroke={COLORS.revenue}
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Total Bookings - Purple */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-gray-400" />
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: COLORS.bookings }} />
            </div>
          </div>
          <h3 className="text-xs text-gray-600 font-medium mb-1">Total Bookings</h3>
          <p className="text-3xl font-bold text-gray-900">
            {displayData.bookings.total}
          </p>
          <div className="flex items-center gap-3 mt-1 text-xs">
            <span className="text-gray-600">{displayData.bookings.confirmed} confirmed</span>
            <span className="text-gray-600">{displayData.bookings.pending} pending</span>
          </div>
          
          {/* Mini bar indicator */}
          <div className="flex gap-1 mt-2 h-8 items-end">
            {displayData.bookings.total > 0 ? (
              <>
                <div className="flex-1 rounded-t" style={{ 
                  backgroundColor: COLORS.confirmed, 
                  height: `${Math.max(20, safePercent(displayData.bookings.confirmed, displayData.bookings.total))}%`
                }} />
                <div className="flex-1 rounded-t" style={{ 
                  backgroundColor: COLORS.pending, 
                  height: `${Math.max(15, safePercent(displayData.bookings.pending, displayData.bookings.total))}%`
                }} />
                <div className="flex-1 rounded-t" style={{ 
                  backgroundColor: COLORS.cancelled, 
                  height: `${Math.max(10, safePercent(displayData.bookings.cancelled, displayData.bookings.total))}%`
                }} />
              </>
            ) : (
              <>
                <div className="flex-1 rounded-t bg-gray-200" style={{ height: '30%' }} />
                <div className="flex-1 rounded-t bg-gray-200" style={{ height: '20%' }} />
                <div className="flex-1 rounded-t bg-gray-200" style={{ height: '10%' }} />
              </>
            )}
          </div>
        </div>

        {/* Total Clients - Blue */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-gray-400" />
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: COLORS.clients }} />
            </div>
          </div>
          <h3 className="text-xs text-gray-600 font-medium mb-1">New Clients</h3>
          <p className="text-3xl font-bold text-gray-900">
            {displayData.clients.total}
          </p>
          <div className="flex items-center gap-3 mt-1 text-xs">
            <span className="text-gray-600">{displayData.clients.new} leads</span>
            <span className="text-gray-600">{displayData.clients.returning} customers</span>
          </div>
          
          {/* Progress bar */}
          <div className="mt-2">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="h-2 rounded-full transition-all"
                style={{ 
                  backgroundColor: displayData.clients.total > 0 ? COLORS.clients : '#e5e7eb',
                  width: displayData.clients.total > 0 ? `${returningRate}%` : '0%'
                }}
              />
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {returningRate}% already customers
            </p>
          </div>
        </div>

        {/* Conversion Rate - Orange */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-gray-400" />
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: COLORS.conversion }} />
            </div>
          </div>
          <h3 className="text-xs text-gray-600 font-medium mb-1">Conversion Rate</h3>
          <p className="text-3xl font-bold text-gray-900">
            {formatPercent(displayData.conversionRate)}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Avg deal: {formatCurrency(displayData.avgDealSize)}
          </p>
          
          {/* Circular progress indicator */}
          <div className="mt-2 flex items-center gap-2">
            <div className="relative w-12 h-12">
              <svg className="transform -rotate-90 w-12 h-12">
                <circle
                  cx="24"
                  cy="24"
                  r="20"
                  stroke="#e5e7eb"
                  strokeWidth="4"
                  fill="transparent"
                />
                <circle
                  cx="24"
                  cy="24"
                  r="20"
                  stroke={displayData.conversionRate > 0 ? COLORS.conversion : '#e5e7eb'}
                  strokeWidth="4"
                  fill="transparent"
                  strokeDasharray={`${2 * Math.PI * 20}`}
                  strokeDashoffset={`${2 * Math.PI * 20 * (1 - Math.min(displayData.conversionRate, 100) / 100)}`}
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <p className="text-xs text-gray-500 flex-1">{insights.conversionInsight}</p>
          </div>
        </div>
      </div>

      {/* Booking Pipeline - Data from API */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold text-gray-900">Booking Pipeline</h3>
          {!hasAnyData && (
            <span className="text-xs text-gray-400">Data will appear as you add clients and bookings</span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {pipelineStages.map((stage, index) => (
            <div key={stage.key} className="flex items-center flex-1 min-w-0">
              <div className="flex-1 text-center">
                <div 
                  className="h-12 rounded-lg flex items-center justify-center text-white font-bold text-lg mb-1.5 transition-all"
                  style={{ 
                    backgroundColor: pipelineData[stage.key as keyof typeof pipelineData] > 0 
                      ? stage.color 
                      : `${stage.color}60` // Faded when zero
                  }}
                >
                  {pipelineData[stage.key as keyof typeof pipelineData]}
                </div>
                <p className="text-xs text-gray-600 font-medium truncate">{stage.label}</p>
              </div>
              {index < pipelineStages.length - 1 && (
                <ArrowRight className="w-3 h-3 text-gray-300 flex-shrink-0 mx-0.5" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Highlights of the Month */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex items-center gap-2 mb-3">
          <Zap className="w-5 h-5 text-amber-500" />
          <h3 className="text-base font-semibold text-gray-900">Highlights</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="text-center p-3 bg-gray-50 rounded-lg">
            <p className="text-2xl font-bold text-gray-900">{displayData.clients.new}</p>
            <p className="text-xs text-gray-600 mt-1">New leads</p>
          </div>
          <div className="text-center p-3 bg-gray-50 rounded-lg">
            <p className="text-2xl font-bold text-gray-900">{displayData.bookings.pending}</p>
            <p className="text-xs text-gray-600 mt-1">Quotes pending</p>
          </div>
          <div className="text-center p-3 bg-gray-50 rounded-lg">
            <p className="text-2xl font-bold text-gray-900">{formatCurrency(displayData.avgDealSize)}</p>
            <p className="text-xs text-gray-600 mt-1">Avg deal size</p>
          </div>
          <div className="text-center p-3 bg-gray-50 rounded-lg">
            <p className="text-2xl font-bold text-gray-900">
              {displayData.destinations && displayData.destinations.length > 0 
                ? displayData.destinations[0].name 
                : 'N/A'}
            </p>
            <p className="text-xs text-gray-600 mt-1">Top destination</p>
          </div>
          <div className="text-center p-3 bg-gray-50 rounded-lg">
            {/* Was the word "WhatsApp", hardcoded and measuring nothing. */}
            <p className="text-2xl font-bold text-gray-900">{pipelineData.followups}</p>
            <p className="text-xs text-gray-600 mt-1">Open follow-ups</p>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Revenue Trend Chart with Forecast */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-semibold text-gray-900">Revenue Trend & Forecast</h3>
            {displayData.revenue.forecastSummary && displayData.revenue.forecastSummary.confidence > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <span className={`px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                  displayData.revenue.forecastSummary.trend === 'up'
                    ? 'bg-green-100 text-green-700'
                    : displayData.revenue.forecastSummary.trend === 'down'
                    ? 'bg-red-100 text-red-700'
                    : 'bg-gray-100 text-gray-700'
                }`}>
                  {displayData.revenue.forecastSummary.trend === 'up' && <><TrendingUp className="w-3 h-3" />Trending Up</>}
                  {displayData.revenue.forecastSummary.trend === 'down' && <><TrendingDown className="w-3 h-3" />Trending Down</>}
                  {displayData.revenue.forecastSummary.trend === 'stable' && <><ArrowRight className="w-3 h-3" />Stable</>}
                </span>
                <span className="text-gray-500">
                  {displayData.revenue.forecastSummary.confidence}% confidence
                </span>
              </div>
            )}
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={displayData.revenue.forecast || displayData.revenue.monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="month"
                stroke="#666"
                style={{ fontSize: '12px' }}
              />
              <YAxis
                stroke="#666"
                style={{ fontSize: '12px' }}
                tickFormatter={(value) => `${getCurrencySymbol(reportingCurrency)}${value.toLocaleString()}`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#fff',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '12px'
                }}
                formatter={(value: any, name?: string) => {
                  if (name === 'confidenceLow' || name === 'confidenceHigh') {
                    return [formatCurrency(value), name === 'confidenceLow' ? 'Low Estimate' : 'High Estimate']
                  }
                  return [formatCurrency(value), 'Revenue']
                }}
              />
              {/* Confidence interval area */}
              {displayData.revenue.forecast && (
                <>
                  <defs>
                    <linearGradient id="confidenceGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={COLORS.revenue} stopOpacity={0.1}/>
                      <stop offset="95%" stopColor={COLORS.revenue} stopOpacity={0.05}/>
                    </linearGradient>
                  </defs>
                  <Line
                    type="monotone"
                    dataKey="confidenceHigh"
                    stroke={COLORS.revenue}
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    dot={false}
                    strokeOpacity={0.3}
                  />
                  <Line
                    type="monotone"
                    dataKey="confidenceLow"
                    stroke={COLORS.revenue}
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    dot={false}
                    strokeOpacity={0.3}
                  />
                </>
              )}
              <Line
                type="monotone"
                dataKey="revenue"
                stroke={COLORS.revenue}
                strokeWidth={3}
                dot={(props: any) => {
                  const { cx, cy, payload } = props
                  if (payload.isForecasted) {
                    return (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={4}
                        fill="white"
                        stroke={COLORS.revenue}
                        strokeWidth={2}
                        strokeDasharray="2 2"
                      />
                    )
                  }
                  return <circle cx={cx} cy={cy} r={4} fill={COLORS.revenue} />
                }}
              />
            </LineChart>
          </ResponsiveContainer>
          <div className="mt-2 space-y-1">
            <div className="p-2 bg-green-50 rounded text-xs text-gray-700">
              <Lightbulb className="w-3.5 h-3.5 inline -mt-0.5 mr-1 text-amber-600" />{insights.revenueInsight}
            </div>
            {displayData.revenue.forecastSummary && displayData.revenue.forecastSummary.nextPeriod > 0 && (
              <div className="p-2 bg-blue-50 rounded text-xs text-gray-700">
                <Sparkles className="w-3.5 h-3.5 inline -mt-0.5 mr-1 text-primary-600" />Forecasted next period revenue: <span className="font-semibold">{formatCurrency(displayData.revenue.forecastSummary.nextPeriod)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Top Destinations Chart with Filter */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-semibold text-gray-900">Top Destinations</h3>
            {displayData.destinations.length > 0 && (
              <select
                value={destinationFilter}
                onChange={(e) => setDestinationFilter(e.target.value)}
                className="text-xs border border-gray-200 rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="all">All Destinations</option>
                {displayData.destinations.map(dest => (
                  <option key={dest.name} value={dest.name}>{dest.name}</option>
                ))}
              </select>
            )}
          </div>
          
          {filteredDestinations.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={filteredDestinations}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis 
                    dataKey="name" 
                    stroke="#666"
                    style={{ fontSize: '12px' }}
                  />
                  <YAxis 
                    stroke="#666"
                    style={{ fontSize: '12px' }}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#fff', 
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                      fontSize: '12px'
                    }}
                    formatter={(value: any, name?: string) => [
                    name === 'revenue' ? formatCurrency(value) : value,
                      name === 'revenue' ? 'Revenue' : 'Bookings'
                    ]}
                  />
                  <Bar 
                    dataKey="bookings" 
                    fill={COLORS.bookings}
                    radius={[8, 8, 0, 0]} 
                  />
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-2 p-2 bg-primary-50 rounded text-xs text-gray-700">
                <Lightbulb className="w-3.5 h-3.5 inline -mt-0.5 mr-1 text-amber-600" />{filteredDestinations[0].name} leads with {filteredDestinations[0].bookings} bookings ({formatCurrency(filteredDestinations[0].revenue)})
              </div>
            </>
          ) : (
            <div className="h-80 flex flex-col items-center justify-center text-center">
              <MapPin className="w-12 h-12 text-gray-300 mb-3" />
              <p className="text-sm text-gray-500 mb-2">No destination data yet</p>
              <p className="text-xs text-gray-400">Data will appear as you add bookings with cities</p>
            </div>
          )}
        </div>
      </div>

      {/* Booking Status Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Pie Chart with Labels and Filter */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-semibold text-gray-900">Booking Status</h3>
          </div>
          
          {displayData.bookings.total > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={[
                    { name: 'Confirmed', value: displayData.bookings.confirmed },
                    { name: 'Pending', value: displayData.bookings.pending },
                    { name: 'Cancelled', value: displayData.bookings.cancelled },
                    { name: 'Completed', value: displayData.bookings.completed || 0 }
                  ]}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {[
                    { name: 'Confirmed', value: displayData.bookings.confirmed },
                    { name: 'Pending', value: displayData.bookings.pending },
                    { name: 'Cancelled', value: displayData.bookings.cancelled },
                    { name: 'Completed', value: displayData.bookings.completed || 0 }
                  ].map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: any) => [value, 'Bookings']} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center">
              <div className="text-center">
                <div className="w-20 h-20 mx-auto rounded-full bg-gray-100 flex items-center justify-center mb-2">
                  <Calendar className="w-8 h-8 text-gray-400" />
                </div>
                <p className="text-xs text-gray-500">No bookings yet</p>
              </div>
            </div>
          )}
          
          {/* Status Legend with Counts */}
          <div className="space-y-2 mt-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: COLORS.confirmed }} />
                <span className="text-xs text-gray-700">Confirmed</span>
              </div>
              <span className="text-xs font-bold text-gray-900">
                {displayData.bookings.confirmed} ({safePercent(displayData.bookings.confirmed, displayData.bookings.total)}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: COLORS.pending }} />
                <span className="text-xs text-gray-700">Pending</span>
              </div>
              <span className="text-xs font-bold text-gray-900">
                {displayData.bookings.pending} ({safePercent(displayData.bookings.pending, displayData.bookings.total)}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: COLORS.cancelled }} />
                <span className="text-xs text-gray-700">Cancelled</span>
              </div>
              <span className="text-xs font-bold text-gray-900">
                {displayData.bookings.cancelled} ({safePercent(displayData.bookings.cancelled, displayData.bookings.total)}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: COLORS.completed }} />
                <span className="text-xs text-gray-700">Completed</span>
              </div>
              <span className="text-xs font-bold text-gray-900">
                {displayData.bookings.completed || 0} ({safePercent(displayData.bookings.completed || 0, displayData.bookings.total)}%)
              </span>
            </div>
          </div>
          
          <div className="mt-3 p-2 bg-amber-50 rounded text-xs text-gray-700">
            <Lightbulb className="w-3.5 h-3.5 inline -mt-0.5 mr-1 text-amber-600" />{insights.bookingInsight}
          </div>
        </div>

        {/* Destination Revenue Breakdown */}
        <div className="lg:col-span-2 bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <h3 className="text-base font-semibold text-gray-900 mb-3">Revenue by Destination</h3>
          {displayData.destinations && displayData.destinations.length > 0 ? (
            <div className="space-y-3">
              {displayData.destinations.map((dest, index) => (
                <div key={dest.name}>
                  <div className="flex justify-between items-center mb-2">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium text-gray-900">{dest.name}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-bold text-gray-900">{formatCurrency(dest.revenue)}</span>
                      <span className="text-xs text-gray-500 ml-2">({dest.bookings} bookings)</span>
                    </div>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="h-2 rounded-full transition-all duration-500"
                      style={{ 
                        backgroundColor: COLORS.revenue,
                        width: `${displayData.destinations[0].revenue > 0 ? (dest.revenue / displayData.destinations[0].revenue) * 100 : 0}%` 
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <MapPin className="w-12 h-12 text-gray-300 mb-3" />
              <p className="text-sm text-gray-500 mb-2">No destination data yet</p>
              <p className="text-xs text-gray-400">Revenue will appear as you add itineraries with cities</p>
            </div>
          )}
        </div>
      </div>

      <ReplyTimes range={timeRange} />
      <SalesFunnel range={timeRange} />
      <FollowUps range={timeRange} />

      {/* Quick Actions - Enhanced */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <h3 className="text-base font-semibold text-gray-900 mb-3">Quick Actions</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Link href="/itineraries" className="p-3 border border-gray-200 rounded-lg hover:shadow-md hover:border-primary-300 transition-all text-left group">
            <div className="flex items-center gap-2 mb-2">
              <Activity className="w-4 h-4 text-gray-400 group-hover:text-primary-600 transition-colors" />
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: COLORS.revenue }} />
            </div>
            <p className="text-sm font-medium text-gray-900">View Bookings</p>
            <p className="text-xs text-gray-500 mt-1">See all itineraries</p>
          </Link>
          
          <Link href="/calendar" className="p-3 border border-gray-200 rounded-lg hover:shadow-md hover:border-blue-300 transition-all text-left group">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="w-4 h-4 text-gray-400 group-hover:text-blue-600 transition-colors" />
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: COLORS.clients }} />
            </div>
            <p className="text-sm font-medium text-gray-900">Booking Calendar</p>
            <p className="text-xs text-gray-500 mt-1">See schedule</p>
          </Link>
          
          <Link href="/clients" className="p-3 border border-gray-200 rounded-lg hover:shadow-md hover:border-primary-300 transition-all text-left group">
            <div className="flex items-center gap-2 mb-2">
              <Users className="w-4 h-4 text-gray-400 group-hover:text-primary-600 transition-colors" />
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: COLORS.bookings }} />
            </div>
            <p className="text-sm font-medium text-gray-900">Client Insights</p>
            <p className="text-xs text-gray-500 mt-1">View all clients</p>
          </Link>
          
          <Link href="/tasks?type=follow-up" className="p-3 border border-gray-200 rounded-lg hover:shadow-md hover:border-green-300 transition-all text-left group">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-4 h-4 text-gray-400 group-hover:text-green-600 transition-colors" />
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: COLORS.followups }} />
            </div>
            <p className="text-sm font-medium text-gray-900">Follow-ups</p>
            <p className="text-xs text-gray-500 mt-1">Pending tasks</p>
          </Link>
        </div>
      </div>
    </div>
  )
}

