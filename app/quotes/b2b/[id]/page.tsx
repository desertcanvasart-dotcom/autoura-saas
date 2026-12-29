'use client'

import { use, useState, useEffect, useMemo } from 'react'
import { answersQuery, EXPIRED_ASK, postAsking } from '@/lib/quotes/post-asking'
import type { PriceTable } from '@/lib/quotes/price-table'
import { previewBeforeSend } from '@/lib/email/show-preview'
import { createClient } from '@/app/supabase'
import Link from 'next/link'
import PricingTable from '@/components/quotes/PricingTable'
import StatusManager from '@/components/quotes/StatusManager'
import {
  FileText, Building2, Mail, Phone, Calendar, DollarSign,
  ArrowLeft, Edit, Download, Send, Clock, AlertCircle, Loader2,
  MapPin, Users, CheckCircle, XCircle, Eye, Globe, MessageCircle, Calculator
} from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { quoteCompleteness } from '@/lib/pricing/quote-completeness'
import { sortByItineraryFlow } from '@/lib/pricing/breakdown-order'
import { DayBandBlock, groupByDay } from '@/components/pricing/DayBand'

/** A line as the calculator saved it into services_snapshot. */
type SavedQuoteLine = {
  service_id?: string
  service_name?: string
  service_category?: string
  day_number?: number | null
  line_total?: number | string | null
  unpriced?: boolean
  issue?: string
}
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { VocabLabel } from '@/components/vocabulary'
import ConvertToBookingButton from '@/components/quotes/ConvertToBookingButton'
import { postQuoteSend } from '@/lib/quotes/send-quote-client'

interface B2BQuote {
  id: string
  quote_number: string
  status: string
  tier: string
  tour_leader_included: boolean
  guide_grade?: string | null
  guide_mode?: string | null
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
  pricing_table: PriceTable
  tour_leader_cost: number | null
  valid_from: string | null
  valid_until: string | null
  season: string | null
  internal_notes: string | null
  // Entered when the quote is saved from the B2B Calculator.
  notes?: string | null
  client_name?: string | null
  client_email?: string | null
  client_phone?: string | null
  client_nationality?: string | null
  /** Set when an AI agent made the quote (migration 484). */
  agent_name?: string | null
  terms_and_conditions: string | null
  pdf_url: string | null
  services_snapshot?: unknown
  created_at: string | null
  b2b_partners: {
    id: string
    company_name: string
    partner_code: string
    contact_name: string | null
    email: string | null
    phone: string | null
    country: string | null
  } | null
  itineraries: {
    id: string
    itinerary_code: string
    trip_name: string | null
    start_date: string | null
    end_date: string | null
    total_days: number | null
  } | null
}

const STATUS_COLORS: Record<string, { bg: string; text: string; border: string; icon: any }> = {
  draft: { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300', icon: Clock },
  sent: { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-300', icon: Send },
  accepted: { bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-300', icon: CheckCircle },
  rejected: { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-300', icon: XCircle },
  expired: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-300', icon: AlertCircle }
}

// params is a Promise in a client page (Next 15+): reading params.id
// directly gave undefined, and the page asked for quote "undefined".
export default function B2BQuoteDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise)
  const supabase = createClient()
  const dialog = useConfirmDialog()
  const [quote, setQuote] = useState<B2BQuote | null>(null)

  // What this quote could not price, read from its own saved lines
  // (lib/pricing/quote-completeness.ts) — no separate flag to drift.
  const completeness = useMemo(() => quoteCompleteness(quote?.services_snapshot), [quote])

  // The quote's own saved lines, in the order the day runs.
  const savedLines = useMemo(() => {
    const raw = Array.isArray(quote?.services_snapshot) ? (quote?.services_snapshot as SavedQuoteLine[]) : []
    return sortByItineraryFlow(raw, l => ({
      id: String(l.service_id ?? ''),
      category: String(l.service_category ?? ''),
      dayNumber: l.day_number ?? null,
    }))
  }, [quote])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pdfGenerating, setPdfGenerating] = useState(false)
  const [sending, setSending] = useState(false)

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
            id,
            company_name,
            partner_code,
            contact_name,
            email,
            phone,
            country
          ),
          itineraries (
            id,
            itinerary_code,
            trip_name,
            start_date,
            end_date,
            total_days
          )
        `)
        .eq('id', params.id)
        .single()

      if (error) throw error
      setQuote({
        ...data,
        // JSONB column; the app-level shape is pax-count -> { pp, total }
        pricing_table: data.pricing_table as unknown as B2BQuote['pricing_table'],
      })
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDownloadPDF = async () => {
    if (!quote) return

    // A quote with services the engine could not price is refused by the
    // route. Ask here rather than showing that refusal as an error: the
    // operator may know the missing pieces and mean to send it anyway.
    let allowIncomplete = false
    if (!completeness.complete) {
      allowIncomplete = window.confirm(
        `${completeness.gaps.length} service(s) in this quote have no price:\n\n` +
          completeness.gaps
            .slice(0, 5)
            .map(g => `• ${g.day ? `Day ${g.day}: ` : ''}${g.name} — ${g.issue}`)
            .join('\n') +
          (completeness.gaps.length > 5 ? `\n• …and ${completeness.gaps.length - 5} more` : '') +
          '\n\nGenerate the PDF anyway?'
      )
      if (!allowIncomplete) return
    }

    try {
      setPdfGenerating(true)

      const response = await postAsking(answers => fetch(`/api/quotes/b2b/${quote.id}/generate-pdf${answersQuery(answers)}`), {
        gaps: error => dialog.confirm({ message: `${error} Make the PDF anyway?` }),
        expired: error => dialog.confirm({ message: `${error} ${EXPIRED_ASK}` }),
      }, allowIncomplete ? { allow_incomplete: true } : {})
      if (!response) return

      if (!response.ok) {
        // The route returns real reasons (e.g. 'Quote not found') — show
        // them instead of a generic failure (A-item 18).
        const body = await response.json().catch(() => ({}))
        throw new Error(body.error || 'Failed to generate PDF')
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `b2b-rate-sheet-${quote.quote_number}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      // Refresh quote data to get updated PDF URL
      await fetchQuote()
    } catch (err: any) {
      showToast('error', `Error generating PDF: ${err.message}`)
    } finally {
      setPdfGenerating(false)
    }
  }

  const handleSendQuote = async (method: 'email' | 'whatsapp' = 'email') => {
    if (method === 'email') {
      if (!quote || !quote.b2b_partners?.email) {
        showToast('error', 'Cannot send rate sheet: No partner email address found')
        return
      }

      try {
        setSending(true)
        if (!(await previewBeforeSend(`/api/quotes/b2b/${quote.id}/send`, { allow_incomplete: true }))) return

        // Unpriced services: ask, then send anyway only if confirmed.
        const sent = await postQuoteSend(`/api/quotes/b2b/${quote.id}/send`, (message) => dialog.confirm({ message }))
        if (sent.cancelled) return
        const { response, data } = sent

        if (!response.ok) {
          throw new Error(data.error || 'Failed to send rate sheet')
        }

        showToast('success', `Rate sheet sent successfully via email to ${data.email}!`)

        // Refresh quote data to update status
        await fetchQuote()
      } catch (err: any) {
        showToast('error', `Error sending rate sheet: ${err.message}`)
      } finally {
        setSending(false)
      }
    } else {
      // WhatsApp
      if (!quote || !quote.b2b_partners?.phone) {
        showToast('error', 'Cannot send rate sheet: No partner phone number found')
        return
      }

      const recipientName = quote.b2b_partners.contact_name || quote.b2b_partners.company_name
      const confirmed = await dialog.confirm({
        message: `Send this rate sheet to ${recipientName} via WhatsApp at ${quote.b2b_partners.phone}?`
      })

      if (!confirmed) return

      try {
        setSending(true)

        // Unpriced services: ask, then send anyway only if confirmed.
        const sent = await postQuoteSend(`/api/quotes/b2b/${quote.id}/send-whatsapp`, (message) => dialog.confirm({ message }))
        if (sent.cancelled) return
        const { response, data } = sent

        if (!response.ok) {
          throw new Error(data.error || 'Failed to send rate sheet')
        }

        showToast('success', `Rate sheet sent successfully via WhatsApp to ${data.phone}!${data.warning ? '\n\nNote: ' + data.warning : ''}`)

        // Refresh quote data to update status
        await fetchQuote()
      } catch (err: any) {
        showToast('error', `Error sending rate sheet via WhatsApp: ${err.message}`)
      } finally {
        setSending(false)
      }
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-primary-600 animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">Loading quote...</p>
        </div>
      </div>
    )
  }

  if (error || !quote) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 max-w-md">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-red-800 text-center mb-2">Quote Not Found</h3>
          <p className="text-sm text-red-600 text-center mb-4">{error || 'This quote does not exist.'}</p>
          <Link
            href="/quotes?tab=b2b"
            className="block w-full px-4 py-2 bg-red-600 text-white rounded-lg font-medium text-center hover:bg-red-700"
          >
            Back to Quotes
          </Link>
        </div>
      </div>
    )
  }

  const statusConfig = STATUS_COLORS[quote.status] || STATUS_COLORS.draft
  const StatusIcon = statusConfig.icon

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between mb-4">
            <Link
              href="/quotes?tab=b2b"
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="text-sm font-medium">Back to B2B Quotes</span>
            </Link>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleDownloadPDF}
                disabled={pdfGenerating}
                className="h-10 px-4 whitespace-nowrap shrink-0 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {pdfGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    Quote PDF
                  </>
                )}
              </button>
              <Link
                href={`/quotes/b2b/${quote.id}/edit`}
                className="h-10 px-4 whitespace-nowrap shrink-0 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 inline-flex items-center justify-center gap-2"
              >
                <Edit className="w-4 h-4" />
                Edit
              </Link>
              <button
                type="button"
                onClick={() => handleSendQuote('email')}
                disabled={sending || !quote.b2b_partners?.email}
                className="h-10 px-4 whitespace-nowrap shrink-0 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {sending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" />
                    Send Email
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleSendQuote('whatsapp')}
                disabled={sending || !quote.b2b_partners?.phone}
                className="h-10 px-4 whitespace-nowrap shrink-0 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                title={!quote.b2b_partners?.phone ? 'No phone number available' : 'Send via WhatsApp'}
              >
                {sending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp
                  </>
                )}
              </button>
              <ConvertToBookingButton quoteId={quote.id} quoteType="b2b" quoteNumber={quote.quote_number} status={quote.status} />
            </div>
          </div>

          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-2xl font-semibold text-gray-900">{quote.quote_number}</h1>
                <StatusManager
                  quoteId={quote.id}
                  quoteType="b2b"
                  currentStatus={quote.status}
                  onStatusChange={fetchQuote}
                />
                {quote.tour_leader_included && (
                  <span className="px-3 py-1 rounded-full text-sm font-medium bg-amber-100 text-amber-700">
                    Tour Leader +1
                  </span>
                )}
                {quote.guide_mode === 'throughout' && (
                  <span className="px-3 py-1 rounded-full text-sm font-medium bg-[#e8ede3] text-[#4a5c35]">
                    +1 Guide{quote.guide_grade ? <>{' \u00b7 '}<VocabLabel kind="guide_grade" value={quote.guide_grade} /></> : null}
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-500">
                Created {quote.created_at ? new Date(quote.created_at).toLocaleDateString() : '—'}
                {quote.agent_name && ` • Drafted by ${quote.agent_name} (AI agent)`}
                {quote.season && ` • ${quote.season}`}
              </p>
            </div>

            <div className="text-right">
              <div className="text-sm text-gray-500 mb-1">Service Tier</div>
              <div className="text-2xl font-bold text-gray-900">
                {quote.tier.charAt(0).toUpperCase() + quote.tier.slice(1)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* What this quote could not price. The PDF and the booking refuse it
            until an operator says otherwise, so it is said plainly here. */}
        {!completeness.complete && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
              <div>
                <h3 className="text-sm font-semibold text-red-800">
                  {completeness.gaps.length} service{completeness.gaps.length === 1 ? '' : 's'} in this quote {completeness.gaps.length === 1 ? 'has' : 'have'} no price
                </h3>
                <ul className="mt-2 space-y-1 text-sm text-red-700">
                  {completeness.gaps.slice(0, 8).map((gap, i) => (
                    <li key={i}>
                      {gap.day ? <span className="font-medium">Day {gap.day}: </span> : null}
                      {gap.name} — {gap.issue}
                    </li>
                  ))}
                  {completeness.gaps.length > 8 && (
                    <li>…and {completeness.gaps.length - 8} more</li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        )}
        {/* Partner Information */}
        {quote.b2b_partners && (
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-primary-600" />
              Partner Information
            </h2>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">Company Name</label>
                <div className="text-sm font-medium text-gray-900 mt-1">{quote.b2b_partners.company_name}</div>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">Partner Code</label>
                <div className="text-sm font-medium text-gray-900 mt-1">{quote.b2b_partners.partner_code}</div>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">Country</label>
                <div className="text-sm font-medium text-gray-900 mt-1 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-gray-400" />
                  {quote.b2b_partners.country}
                </div>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">Contact Person</label>
                <div className="text-sm font-medium text-gray-900 mt-1">{quote.b2b_partners.contact_name || 'Not specified'}</div>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">Email</label>
                <div className="text-sm font-medium text-gray-900 mt-1 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-gray-400" />
                  {quote.b2b_partners.email}
                </div>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">Phone</label>
                <div className="text-sm font-medium text-gray-900 mt-1 flex items-center gap-2">
                  <Phone className="w-4 h-4 text-gray-400" />
                  {quote.b2b_partners.phone || 'Not provided'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Itinerary Information */}
        {quote.itineraries && (
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-primary-600" />
                Linked Itinerary
              </h2>
              <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
                <Link href={`/pricing-grid?itinerary=${quote.itineraries.id}`} className="text-sm text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1">
                  <Calculator className="w-4 h-4" aria-hidden />
                  Open in Quote Builder
                </Link>
                <Link
                  href={`/itineraries/${quote.itineraries.id}`}
                  className="text-sm text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1"
                >
                  View Full Itinerary
                  <ArrowLeft className="w-4 h-4 rotate-180" />
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-4">
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">Itinerary Code</label>
                <div className="text-sm font-medium text-gray-900 mt-1">{quote.itineraries.itinerary_code}</div>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">Trip Name</label>
                <div className="text-sm font-medium text-gray-900 mt-1">{quote.itineraries.trip_name}</div>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">Start Date</label>
                <div className="text-sm font-medium text-gray-900 mt-1 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  {quote.itineraries.start_date ? new Date(quote.itineraries.start_date).toLocaleDateString() : '—'}
                </div>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">Duration</label>
                <div className="text-sm font-medium text-gray-900 mt-1">{quote.itineraries.total_days} days</div>
              </div>
            </div>
          </div>
        )}

        {/* Multi-Pax Pricing Table */}
        <PricingTable
          pricingTable={quote.pricing_table}
          currency={quote.currency}
          tourLeaderIncluded={quote.tour_leader_included}
        />

        {/* What the quote actually holds, line by line. The page showed
            category TOTALS and never the saved lines, so the services a
            partner is quoted for could not be checked against the programme
            at all. Ordered and banded by day like every other breakdown. */}
        {savedLines.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600" />
              Services in this quote
            </h2>
            <div className="space-y-3">
              {groupByDay(savedLines, l => l.day_number).map(group => (
                <DayBandBlock key={group.day ?? 'whole-trip'} day={group.day}>
                  {group.lines.map((line, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-3 text-sm">
                      <span className={line.unpriced ? 'text-red-700' : 'text-gray-700'}>
                        {line.service_name}
                        {line.unpriced && line.issue && (
                          <span className="block text-xs text-red-600">{line.issue}</span>
                        )}
                      </span>
                      {line.unpriced ? (
                        <span className="shrink-0 text-xs font-medium text-red-700">No rate</span>
                      ) : (
                        <span className="shrink-0 font-medium text-gray-900">
                          {quote.currency} {Number(line.line_total ?? 0).toLocaleString()}
                        </span>
                      )}
                    </div>
                  ))}
                </DayBandBlock>
              ))}
            </div>
          </div>
        )}

        {/* Cost Breakdown */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-primary-600" />
            Cost Breakdown
          </h2>

          <div className="grid grid-cols-2 gap-6">
            {/* PPD Costs */}
            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Per Person Double (PPD)</h3>
              <div className="space-y-2">
                {quote.ppd_accommodation > 0 && (
                  <div className="flex items-center justify-between py-2 border-b border-gray-100">
                    <span className="text-sm text-gray-600">Accommodation</span>
                    <span className="text-sm font-medium text-gray-900">
                      {quote.currency} {quote.ppd_accommodation.toLocaleString()} / night
                    </span>
                  </div>
                )}
                {quote.ppd_cruise > 0 && (
                  <div className="flex items-center justify-between py-2 border-b border-gray-100">
                    <span className="text-sm text-gray-600">Cruise</span>
                    <span className="text-sm font-medium text-gray-900">
                      {quote.currency} {quote.ppd_cruise.toLocaleString()} / night
                    </span>
                  </div>
                )}
                {quote.single_supplement > 0 && (
                  <div className="flex items-center justify-between py-2 bg-amber-50 rounded px-2">
                    <span className="text-sm text-amber-700 font-medium">Single Supplement</span>
                    <span className="text-sm font-bold text-amber-700">
                      {quote.currency} {quote.single_supplement.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Fixed Costs */}
            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Fixed Costs (Per Trip)</h3>
              <div className="space-y-2">
                {quote.fixed_transport > 0 && (
                  <div className="flex items-center justify-between py-2 border-b border-gray-100">
                    <span className="text-sm text-gray-600">Transportation</span>
                    <span className="text-sm font-medium text-gray-900">
                      {quote.currency} {quote.fixed_transport.toLocaleString()}
                    </span>
                  </div>
                )}
                {quote.fixed_guide > 0 && (
                  <div className="flex items-center justify-between py-2 border-b border-gray-100">
                    <span className="text-sm text-gray-600">Guide</span>
                    <span className="text-sm font-medium text-gray-900">
                      {quote.currency} {quote.fixed_guide.toLocaleString()}
                    </span>
                  </div>
                )}
                {quote.fixed_other > 0 && (
                  <div className="flex items-center justify-between py-2 border-b border-gray-100">
                    <span className="text-sm text-gray-600">Other</span>
                    <span className="text-sm font-medium text-gray-900">
                      {quote.currency} {quote.fixed_other.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Per Person Costs */}
            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Per Person Costs</h3>
              <div className="space-y-2">
                {quote.pp_entrance_fees > 0 && (
                  <div className="flex items-center justify-between py-2 border-b border-gray-100">
                    <span className="text-sm text-gray-600">Entrance Fees</span>
                    <span className="text-sm font-medium text-gray-900">
                      {quote.currency} {quote.pp_entrance_fees.toLocaleString()}
                    </span>
                  </div>
                )}
                {quote.pp_meals > 0 && (
                  <div className="flex items-center justify-between py-2 border-b border-gray-100">
                    <span className="text-sm text-gray-600">Meals</span>
                    <span className="text-sm font-medium text-gray-900">
                      {quote.currency} {quote.pp_meals.toLocaleString()}
                    </span>
                  </div>
                )}
                {quote.pp_tips > 0 && (
                  <div className="flex items-center justify-between py-2 border-b border-gray-100">
                    <span className="text-sm text-gray-600">Tips</span>
                    <span className="text-sm font-medium text-gray-900">
                      {quote.currency} {quote.pp_tips.toLocaleString()}
                    </span>
                  </div>
                )}
                {quote.pp_domestic_flights > 0 && (
                  <div className="flex items-center justify-between py-2 border-b border-gray-100">
                    <span className="text-sm text-gray-600">Domestic Flights</span>
                    <span className="text-sm font-medium text-gray-900">
                      {quote.currency} {quote.pp_domestic_flights.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Tour Leader */}
            {quote.tour_leader_included && quote.tour_leader_cost !== null && (
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Tour Leader</h3>
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-amber-700 font-medium">Tour Leader Cost</span>
                    <span className="text-sm font-bold text-amber-700">
                      {quote.currency} {quote.tour_leader_cost.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-amber-600">
                    Cost distributed across paying passengers
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Validity & Notes */}
        <div className="grid grid-cols-2 gap-6">
          {/* Validity */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Validity</h2>
            <div className="space-y-3 text-sm">
              {quote.valid_from && (
                <div>
                  <div className="text-xs text-gray-500 uppercase tracking-wide">Valid From</div>
                  <div className="text-gray-900 mt-1">{new Date(quote.valid_from).toLocaleDateString()}</div>
                </div>
              )}
              {quote.valid_until && (
                <div>
                  <div className="text-xs text-gray-500 uppercase tracking-wide">Valid Until</div>
                  <div className="text-gray-900 mt-1">{new Date(quote.valid_until).toLocaleDateString()}</div>
                </div>
              )}
              {quote.season && (
                <div>
                  <div className="text-xs text-gray-500 uppercase tracking-wide">Season</div>
                  <div className="text-gray-900 mt-1">{quote.season}</div>
                </div>
              )}
            </div>
          </div>

          {/* The client and notes entered on the calculator's Save Quote —
              stored, but never shown anywhere until now. */}
          {(quote.client_name || quote.client_email || quote.client_phone || quote.client_nationality || quote.notes) && (
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4">Client &amp; Notes</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                {quote.client_name && (<><dt className="text-gray-500">Client</dt><dd className="text-gray-900">{quote.client_name}</dd></>)}
                {quote.client_email && (<><dt className="text-gray-500">Email</dt><dd className="text-gray-900 break-all">{quote.client_email}</dd></>)}
                {quote.client_phone && (<><dt className="text-gray-500">Phone</dt><dd className="text-gray-900">{quote.client_phone}</dd></>)}
                {quote.client_nationality && (<><dt className="text-gray-500">Nationality</dt><dd className="text-gray-900">{quote.client_nationality}</dd></>)}
              </dl>
              {quote.notes && (
                <div className="mt-3 text-sm text-gray-700 bg-gray-50 rounded-lg p-3 whitespace-pre-wrap">{quote.notes}</div>
              )}
            </div>
          )}

          {/* Internal Notes */}
          {quote.internal_notes && (
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4">Internal Notes</h2>
              <div className="text-sm text-gray-700 bg-gray-50 rounded-lg p-3">
                {quote.internal_notes}
              </div>
            </div>
          )}
        </div>

        {/* Terms & Conditions */}
        {quote.terms_and_conditions && (
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Terms & Conditions</h2>
            <div className="text-sm text-gray-700 bg-gray-50 rounded-lg p-4 whitespace-pre-wrap">
              {quote.terms_and_conditions}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
