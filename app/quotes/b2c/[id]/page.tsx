'use client'

import type { SendPurpose } from '@/lib/quotes/send-quote'
import { quotePartyText, quotePriceRows, rowPrice } from '@/lib/quotes/quote-travellers'
import { previewBeforeSend } from '@/lib/email/show-preview'
import { use, useState, useEffect, useCallback } from 'react'
import { formatMoney } from '@/lib/currency-totals'
import { createClient } from '@/app/supabase'
import Link from 'next/link'
import StatusManager from '@/components/quotes/StatusManager'
import {
  FileText, User, Mail, Phone, Calendar, DollarSign, Percent,
  ArrowLeft, Edit, Download, Send, Eye, CheckCircle, XCircle,
  Clock, AlertCircle, Loader2, MapPin, Users, MessageCircle, Calculator
} from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import ConvertToBookingButton from '@/components/quotes/ConvertToBookingButton'
import { postQuoteSend } from '@/lib/quotes/send-quote-client'
import { openItems, savedChecklist } from '@/lib/requests/checklist'
import SendQuoteDialog, { type WordingPreview } from '@/components/quotes/SendQuoteDialog'
import type { SendWording } from '@/lib/quotes/send-wording'
import QuoteLanguageCard from '@/components/quotes/QuoteLanguageCard'
import QuoteVariantsCard, { type OfferedLevel } from '@/components/quotes/QuoteVariantsCard'
import QuoteSaleCard from '@/components/quotes/QuoteSaleCard'
import { readQuoteSale } from '@/lib/promotions/sale'
import type { QuoteGroup } from '@/lib/quotes/quote-variants'
import { isOpenQuote } from '@/lib/quotes/variant-choices'
import QuotePageLinkCard from '@/components/quotes/QuotePageLinkCard'
import TripWritingCard from '@/components/quotes/TripWritingCard'
import { initialSendParts, SEND_PARTS_LABEL, type SendChannel, type SendParts } from '@/lib/quotes/send-parts'

interface CostBreakdown {
  accommodation?: number
  transportation?: number
  entrance_fees?: number
  meals?: number
  guide?: number
  cruise?: number
  domestic_flights?: number
  tips?: number
  other?: number
}

interface B2CQuote {
  id: string
  quote_number: string
  agent_name?: string | null
  status: string
  /** The Send dialog's last choice per channel (migration 498). */
  send_parts?: unknown
  num_travelers: number
  tier: string
  total_cost: number
  margin_percent: number
  selling_price: number
  price_per_person: number
  child_prices?: unknown
  /** The sale inside selling_price (migration 518). */
  sale?: unknown
  season_name?: string | null
  season_percent?: number | null
  season_premium?: number | null
  currency: string
  cost_breakdown: CostBreakdown | null
  created_at: string | null
  valid_until: string | null
  sent_at: string | null
  viewed_at: string | null
  internal_notes: string | null
  client_notes: string | null
  pdf_url: string | null
  clients: {
    id: string
    full_name: string | null
    email: string | null
    phone: string | null
    nationality: string | null
  } | null
  itineraries: {
    id: string
    itinerary_code: string
    trip_name: string | null
    start_date: string | null
    end_date: string | null
    total_days: number | null
    num_adults: number | null
    num_children: number | null
    /** What the customer asked for, as it stood at the last save. */
    request_checklist?: unknown
  } | null
}

const STATUS_COLORS: Record<string, { bg: string; text: string; border: string; icon: any }> = {
  draft: { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300', icon: Clock },
  sent: { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-300', icon: Send },
  viewed: { bg: 'bg-primary-100', text: 'text-primary-700', border: 'border-primary-300', icon: Eye },
  accepted: { bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-300', icon: CheckCircle },
  rejected: { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-300', icon: XCircle },
  expired: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-300', icon: AlertCircle }
}

// params is a Promise in a client page (Next 15+): reading params.id
// directly gave undefined, and the page asked for quote "undefined".
export default function B2CQuoteDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise)
  const supabase = createClient()
  const dialog = useConfirmDialog()
  const [quote, setQuote] = useState<B2CQuote | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pdfGenerating, setPdfGenerating] = useState(false)
  const [sending, setSending] = useState(false)
  // The Send dialog (web page, PDF or both) and the quote page link.
  const [sendChannel, setSendChannel] = useState<SendChannel | null>(null)
  const [pageUrl, setPageUrl] = useState<string | null>(null)
  const [linkRefresh, setLinkRefresh] = useState(0)
  // The story is part of what is translated: the language card follows it.
  const [storyVersion, setStoryVersion] = useState(0)
  // The versions of this trip, and the languages the company has guides in.
  const [versions, setVersions] = useState<{ group: QuoteGroup; languages: string[]; levels: OfferedLevel[]; onPage: string[] } | null>(null)

  useEffect(() => {
    fetchQuote()
  }, [params.id])

  const fetchQuote = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('b2c_quotes')
        .select(`
          *,
          clients (
            id,
            full_name,
            email,
            phone,
            nationality
          ),
          itineraries (
            id,
            itinerary_code,
            trip_name,
            start_date,
            end_date,
            total_days,
            num_adults,
            num_children,
            request_checklist
          )
        `)
        .eq('id', params.id)
        .single()

      if (error) throw error
      setQuote({ ...data, cost_breakdown: data.cost_breakdown as CostBreakdown | null })
      // Extra: the page works without it.
      const read = await fetch(`/api/quotes/b2c/${params.id}/variants`).then(r => r.json()).catch(() => null)
      setVersions(read?.success ? { group: read.group, languages: read.languages ?? [], levels: read.levels ?? [], onPage: read.onPage ?? [] } : null)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDownloadPDF = async () => {
    if (!quote) return

    try {
      setPdfGenerating(true)

      const pdf = (query = '') => fetch(`/api/quotes/b2c/${quote.id}/generate-pdf${query}`)
      let response = await pdf()
      // Services with no price: ask, as sending does.
      if (response.status === 422) {
        const refusal = await response.clone().json().catch(() => ({}))
        if (Array.isArray(refusal.gaps) && refusal.gaps.length > 0) {
          if (!(await dialog.confirm({ message: `${refusal.error} Make the PDF anyway?` }))) return
          response = await pdf('?allow_incomplete=true')
        }
      }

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
      link.download = `quote-${quote.quote_number}.pdf`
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

  /** Opens the Send dialog: the person chooses the web page, the PDF or both. */
  const handleSendQuote = async (method: SendChannel = 'email') => {
    if (!quote) return
    if (method === 'email' && !quote.clients?.email) {
      showToast('error', 'Cannot send quote: No client email address found')
      return
    }
    if (method === 'whatsapp' && !quote.clients?.phone) {
      showToast('error', 'Cannot send quote: No client phone number found')
      return
    }
    if (notInQuote.length > 0 && !(await dialog.confirm({
      title: 'Not in the quote',
      message: `The customer asked for this, and it is not in the quote: ${notInQuote.map(i => i.label).join('; ')}. Send it anyway?`,
      confirmText: 'Send anyway',
    }))) return
    setSendChannel(method)
  }

  const notInQuote = openItems(savedChecklist(quote?.itineraries?.request_checklist))

  // The standard wording, in the customer's language, for the Send dialog to edit.
  const loadWording = useCallback(async (parts: SendParts, withVersions: string[], purpose: SendPurpose): Promise<WordingPreview> => {
    const res = await fetch(`/api/quotes/b2c/${params.id}/message-preview`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel: sendChannel, parts, purpose, ...(withVersions.length ? { with_versions: withVersions } : {}) }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.success) throw new Error(data.error || 'The message could not be prepared')
    return data as WordingPreview
  }, [params.id, sendChannel])

  const doSend = async (method: SendChannel, parts: SendParts, withVersions: string[], wording: SendWording = {}, purpose: SendPurpose = 'quote') => {
    if (!quote) return
    try {
      setSending(true)
      // Unpriced services: ask, then send anyway only if confirmed.
      const url = method === 'email' ? `/api/quotes/b2c/${quote.id}/send` : `/api/quotes/b2c/${quote.id}/send-whatsapp`
      const sent = await postQuoteSend(url, (message) => dialog.confirm({ message }), { parts, purpose, ...(withVersions.length ? { with_versions: withVersions } : {}), ...wording })
      if (sent.cancelled) return
      const { response, data } = sent
      if (!response.ok) throw new Error(data.error || 'Failed to send quote')

      setSendChannel(null)
      const what = purpose === 'confirm' ? 'accept to confirm, same page link' : `${SEND_PARTS_LABEL[parts]}${withVersions.length ? `, with ${withVersions.length + 1} prices` : ''}`
      showToast('success', method === 'email'
        ? `Quote sent by email to ${data.email} (${what})${data.inThread ? ', as a reply in their conversation' : ''}.`
        : `Quote sent by WhatsApp to ${data.phone} (${what}).${data.warning ? '\n\nNote: ' + data.warning : ''}`)
      setLinkRefresh(n => n + 1)
      await fetchQuote()
    } catch (err: any) {
      showToast('error', `Error sending quote${method === 'whatsapp' ? ' via WhatsApp' : ''}: ${err.message}`)
    } finally {
      setSending(false)
    }
  }

  /** The whole email as it would go. Services with no price are asked about when it is sent. */
  const previewEmail = async (parts: SendParts, withVersions: string[], wording: SendWording, purpose: SendPurpose) => {
    try {
      return await previewBeforeSend(`/api/quotes/b2c/${params.id}/send`, { parts, purpose, ...(withVersions.length ? { with_versions: withVersions } : {}), ...wording, allow_incomplete: true })
    } catch (e) {
      showToast('error', (e as Error).message)
      return false
    }
  }

  /** "Preview the page" before any link exists: make one (sends nothing). */
  const previewPage = async () => {
    if (!quote) return
    try {
      const made = await postQuoteSend(`/api/quotes/b2c/${quote.id}/page-link`, (message) => dialog.confirm({ message }), {}, 'Make the page anyway?')
      if (made.cancelled) return
      const { data } = made
      if (!made.response.ok || !data.success || !data.link) throw new Error(data.error || 'The link could not be made')
      setPageUrl(data.link.url)
      setLinkRefresh(n => n + 1)
      window.open(data.link.url, '_blank', 'noopener')
    } catch (e) {
      showToast('error', (e as Error).message)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-3" />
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
            href="/quotes?tab=b2c"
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

  const costBreakdownEntries = Object.entries(quote.cost_breakdown || {}).filter(([_, value]) => value > 0)

  // The Send dialog can add the other versions' prices, from the main quote.
  const otherPrices = versions?.group.main.id === quote.id && isOpenQuote(versions.group.main.status)
    ? versions.group.variants.filter(v => isOpenQuote(v.status)).map(v => ({ id: v.id, number: v.number, label: v.label, price: formatMoney(v.total, v.currency), outOfDate: v.outOfDate }))
    : []

  // With children: who travels and what each pays; otherwise null.
  const sale = readQuoteSale(quote.sale)
  const party = quotePartyText(quote)
  const priceRows = quotePriceRows(quote)

  return (
    <>
      {sendChannel && (
        <SendQuoteDialog
          open
          channel={sendChannel}
          recipientName={quote.clients?.full_name || 'the client'}
          recipient={(sendChannel === 'email' ? quote.clients?.email : quote.clients?.phone) || ''}
          initialParts={initialSendParts(sendChannel, quote.send_parts)}
          itineraryId={quote.itineraries?.id ?? null}
          pagePreviewUrl={pageUrl}
          onPreviewPage={previewPage}
          onPreviewEmail={previewEmail}
          busy={sending}
          otherPrices={otherPrices}
          onSend={(parts, both, wording, purpose) => doSend(sendChannel, parts, both, wording, purpose)}
          canConfirm={!!quote.sent_at}
          loadWording={loadWording}
          onClose={() => setSendChannel(null)}
        />
      )}
      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <div className="bg-white border-b border-gray-200">
          <div className="max-w-6xl mx-auto px-4 py-4">
            <div className="flex items-center justify-between mb-4">
              <Link
              href="/quotes?tab=b2c"
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="text-sm font-medium">Back to B2C Quotes</span>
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
              <button
                type="button"
                onClick={() => handleSendQuote('email')}
                disabled={sending || !quote.clients?.email}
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
                disabled={sending || !quote.clients?.phone}
                className="h-10 px-4 whitespace-nowrap shrink-0 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                title={!quote.clients?.phone ? 'No phone number available' : 'Send via WhatsApp'}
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
              <ConvertToBookingButton quoteId={quote.id} quoteType="b2c" quoteNumber={quote.quote_number} status={quote.status} />
            </div>
          </div>

          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-2xl font-semibold text-gray-900">{quote.quote_number}</h1>
                <StatusManager
                  quoteId={quote.id}
                  quoteType="b2c"
                  currentStatus={quote.status}
                  onStatusChange={fetchQuote}
                />
              </div>
              {quote.created_at && (
                <p className="text-sm text-gray-500">
                  Created {new Date(quote.created_at).toLocaleDateString()} at {new Date(quote.created_at).toLocaleTimeString()}{quote.agent_name && ` • Drafted by ${quote.agent_name} (AI agent)`}
                </p>
              )}
            </div>

            <div className="text-right">
              <div className="text-sm text-gray-500 mb-1">Total Selling Price</div>
              <div className="text-3xl font-bold text-gray-900">
                {quote.currency} {Number(quote.selling_price ?? 0).toLocaleString()}
              </div>
              <div className="text-sm text-gray-500 mt-1">
                {party ?? <>{quote.currency} {Number(quote.price_per_person ?? 0).toLocaleString()} per person × {quote.num_travelers}</>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Main Info */}
          <div className="lg:col-span-2 min-w-0 space-y-6">
            {notInQuote.length > 0 && (
              <div role="status" className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900">
                <p className="font-semibold">The customer asked for this, and it is not in the quote</p>
                <ul className="mt-1 list-disc pl-5">
                  {notInQuote.map((i, n) => <li key={n}>{i.label}{i.why ? ` (${i.why})` : ''}</li>)}
                </ul>
                {quote.itineraries && (
                  <Link href={`/pricing-grid?itinerary=${quote.itineraries.id}`} className="inline-block mt-2 font-medium underline">Open it in the Quote Builder</Link>
                )}
              </div>
            )}
            {/* Client Information */}
            {quote.clients && (
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <User className="w-5 h-5 text-blue-600" />
                  Client Information
                </h2>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide">Full Name</label>
                    <div className="text-sm font-medium text-gray-900 mt-1">{quote.clients.full_name}</div>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide">Nationality</label>
                    <div className="text-sm font-medium text-gray-900 mt-1">{quote.clients.nationality || 'Not specified'}</div>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide">Email</label>
                    <div className="text-sm font-medium text-gray-900 mt-1 flex items-center gap-2">
                      <Mail className="w-4 h-4 text-gray-400" />
                      {quote.clients.email || 'Not provided'}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide">Phone</label>
                    <div className="text-sm font-medium text-gray-900 mt-1 flex items-center gap-2">
                      <Phone className="w-4 h-4 text-gray-400" />
                      {quote.clients.phone || 'Not provided'}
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
                    <MapPin className="w-5 h-5 text-blue-600" />
                    Linked Itinerary
                  </h2>
                  <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
                    <Link href={`/pricing-grid?itinerary=${quote.itineraries.id}`} className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1">
                      <Calculator className="w-4 h-4" aria-hidden />
                      Open in Quote Builder
                    </Link>
                    <Link
                      href={`/itineraries/${quote.itineraries.id}`}
                      className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
                    >
                      View Full Itinerary
                      <ArrowLeft className="w-4 h-4 rotate-180" />
                    </Link>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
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
                      {quote.itineraries.start_date
                        ? new Date(quote.itineraries.start_date).toLocaleDateString()
                        : 'Not set'}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide">Duration</label>
                    <div className="text-sm font-medium text-gray-900 mt-1">{quote.itineraries.total_days} days</div>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide">Travelers</label>
                    <div className="text-sm font-medium text-gray-900 mt-1 flex items-center gap-2">
                      <Users className="w-4 h-4 text-gray-400" />
                      {party ?? <>
                        {quote.itineraries.num_adults} adults
                        {(quote.itineraries.num_children ?? 0) > 0 && `, ${quote.itineraries.num_children} children`}
                      </>}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide">Service Tier</label>
                    <div className="text-sm font-medium text-gray-900 mt-1">
                      {quote.tier.charAt(0).toUpperCase() + quote.tier.slice(1)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Pricing Breakdown */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-blue-600" />
                Pricing Breakdown
              </h2>

              {/* Cost Breakdown */}
              <div className="space-y-2 mb-4">
                <div className="text-sm font-semibold text-gray-700 mb-2">Cost Components</div>
                {costBreakdownEntries.length > 0 ? (
                  costBreakdownEntries.map(([key, value]) => (
                    <div key={key} className="flex items-center justify-between py-2 border-b border-gray-100">
                      <span className="text-sm text-gray-600 capitalize">{key.replace(/_/g, ' ')}</span>
                      <span className="text-sm font-medium text-gray-900">
                        {quote.currency} {value.toLocaleString()}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-gray-500 italic">No cost breakdown available</p>
                )}
              </div>

              {/* Total Cost */}
              <div className="flex items-center justify-between py-3 border-t-2 border-gray-200">
                <span className="text-base font-bold text-gray-900">Total Cost</span>
                <span className="text-base font-bold text-gray-900">
                  {quote.currency} {quote.total_cost.toLocaleString()}
                </span>
              </div>

              {/* Margin */}
              <div className="flex items-center justify-between py-2 bg-blue-50 rounded-lg px-3 mt-2">
                <span className="text-sm text-blue-700 flex items-center gap-2">
                  <Percent className="w-4 h-4" />
                  Margin ({quote.margin_percent}%)
                </span>
                <span className="text-sm font-bold text-blue-700">
                  {quote.currency} {(quote.selling_price + (sale?.discount ?? 0) - Number(quote.season_premium ?? 0) - quote.total_cost).toLocaleString()}
                </span>
              </div>

              {/* Seasonal premium (Settings → Seasonal Premiums), its own line */}
              {Number(quote.season_premium ?? 0) > 0 && (
                <div className="flex items-center justify-between py-2 bg-amber-50 rounded-lg px-3 mt-2">
                  <span className="text-sm text-amber-800">
                    Seasonal premium{quote.season_name ? ` — ${quote.season_name}` : ''} ({Number(quote.season_percent ?? 0)}%)
                  </span>
                  <span className="text-sm font-bold text-amber-800">
                    {quote.currency} {Number(quote.season_premium).toLocaleString()}
                  </span>
                </div>
              )}

              {/* The sale (Settings → Sales and discounts), its own line */}
              {sale && (
                <div className="flex items-center justify-between py-2 bg-green-50 rounded-lg px-3 mt-2">
                  <span className="text-sm text-green-800">
                    Sale: {sale.name}{sale.kind === 'percent' ? ` (${sale.value}%)` : ''}
                  </span>
                  <span className="text-sm font-bold text-green-800">
                    −{quote.currency} {sale.discount.toLocaleString()}
                  </span>
                </div>
              )}

              {/* Selling Price */}
              <div className="flex items-center justify-between py-3 border-t-2 border-gray-300 mt-3">
                <span className="text-lg font-bold text-gray-900">Selling Price</span>
                <span className="text-lg font-bold text-blue-600">
                  {quote.currency} {Number(quote.selling_price ?? 0).toLocaleString()}
                </span>
              </div>

              {/* Per Person: with children, what each traveller pays */}
              {priceRows ? priceRows.map((row, i) => (
                <div key={i} className="flex items-center justify-between py-2 bg-gray-50 rounded-lg px-3 mt-2">
                  <span className="text-sm text-gray-600">{row.label}{row.count > 1 ? ` × ${row.count}` : ''}</span>
                  <span className="text-sm font-bold text-gray-900">{rowPrice(row, v => `${quote.currency} ${v.toLocaleString()}`)}</span>
                </div>
              )) : <div className="flex items-center justify-between py-2 bg-gray-50 rounded-lg px-3 mt-2">
                <span className="text-sm text-gray-600">Price per Person ({quote.num_travelers} travelers)</span>
                <span className="text-sm font-bold text-gray-900">
                  {quote.currency} {Number(quote.price_per_person ?? 0).toLocaleString()}
                </span>
              </div>}
            </div>

            {/* Notes */}
            {(quote.internal_notes || quote.client_notes) && (
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Notes</h2>
                {quote.internal_notes && (
                  <div className="mb-4">
                    <label className="text-xs text-gray-500 uppercase tracking-wide">Internal Notes</label>
                    <div className="text-sm text-gray-700 mt-2 bg-gray-50 rounded-lg p-3">
                      {quote.internal_notes}
                    </div>
                  </div>
                )}
                {quote.client_notes && (
                  <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide">Client-Facing Notes</label>
                    <div className="text-sm text-gray-700 mt-2 bg-blue-50 rounded-lg p-3">
                      {quote.client_notes}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column - Quick Actions & Metadata */}
          <div className="space-y-6">
            {versions && <QuoteVariantsCard quoteId={quote.id} group={versions.group} languages={versions.languages} levels={versions.levels} onPage={versions.onPage} />}
            <QuoteLanguageCard quoteId={quote.id} refreshKey={storyVersion} />
            <QuoteSaleCard quoteId={quote.id} refreshKey={quote.status} onChanged={() => { setLinkRefresh(n => n + 1); void fetchQuote() }} />
            <QuotePageLinkCard quoteId={quote.id} refreshKey={linkRefresh} onLink={setPageUrl} />
            {quote.itineraries?.id && <TripWritingCard quoteId={quote.id} onChanged={() => setStoryVersion(n => n + 1)} />}
            {/* Quick Actions */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="text-sm font-bold text-gray-900 mb-3">Quick Actions</h3>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleSendQuote('email')}
                  disabled={sending || !quote.clients?.email}
                  className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {sending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Mail className="w-4 h-4" />
                      Send via Email
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleSendQuote('whatsapp')}
                  disabled={sending || !quote.clients?.phone}
                  className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  title={!quote.clients?.phone ? 'No phone number available' : 'Send via WhatsApp'}
                >
                  {sending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <MessageCircle className="w-4 h-4" />
                      Send via WhatsApp
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPDF}
                  disabled={pdfGenerating}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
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
                  href={`/quotes/b2c/${quote.id}/edit`}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 flex items-center justify-center gap-2"
                >
                  <Edit className="w-4 h-4" />
                  Edit Quote
                </Link>
              </div>
            </div>

            {/* Metadata */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="text-sm font-bold text-gray-900 mb-3">Quote Details</h3>
              <div className="space-y-3 text-sm">
                <div>
                  <div className="text-xs text-gray-500 uppercase tracking-wide">Created</div>
                  <div className="text-gray-900 mt-1">
                    {quote.created_at ? new Date(quote.created_at).toLocaleDateString() : 'Unknown'}
                  </div>
                </div>
                {quote.valid_until && (
                  <div>
                    <div className="text-xs text-gray-500 uppercase tracking-wide">Valid Until</div>
                    <div className="text-gray-900 mt-1">
                      {new Date(quote.valid_until).toLocaleDateString()}
                    </div>
                  </div>
                )}
                {quote.sent_at && (
                  <div>
                    <div className="text-xs text-gray-500 uppercase tracking-wide">Sent At</div>
                    <div className="text-gray-900 mt-1">
                      {new Date(quote.sent_at).toLocaleDateString()}
                    </div>
                  </div>
                )}
                {quote.viewed_at && (
                  <div>
                    <div className="text-xs text-gray-500 uppercase tracking-wide">Viewed At</div>
                    <div className="text-gray-900 mt-1">
                      {new Date(quote.viewed_at).toLocaleDateString()}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Currency & Travelers */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="text-sm font-bold text-gray-900 mb-3">Configuration</h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Currency</span>
                  <span className="font-medium text-gray-900">{quote.currency}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Travelers</span>
                  <span className="font-medium text-gray-900">{party ?? quote.num_travelers}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Tier</span>
                  <span className="font-medium text-gray-900">
                    {quote.tier.charAt(0).toUpperCase() + quote.tier.slice(1)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Margin</span>
                  <span className="font-medium text-gray-900">{quote.margin_percent}%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  )
}
