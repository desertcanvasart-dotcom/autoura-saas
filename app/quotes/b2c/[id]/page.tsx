'use client'

import type { SendPurpose } from '@/lib/quotes/send-quote'
import { answersQuery, EXPIRED_ASK, postAsking } from '@/lib/quotes/post-asking'
import { quotePartyText, quotePriceRows, rowPrice } from '@/lib/quotes/quote-travellers'
import { previewBeforeSend } from '@/lib/email/show-preview'
import { use, useState, useEffect, useCallback, type ReactNode } from 'react'
import { formatMoney } from '@/lib/currency-totals'
import { formatDateOnly } from '@/lib/date-utils'
import { quoteMoney } from '@/lib/quotes/list-view'
import { createClient } from '@/app/supabase'
import Link from 'next/link'
import { TierBadge } from '@/components/vocabulary'
import StatusManager from '@/components/quotes/StatusManager'
import { AlertCircle, ArrowLeft, Download, Loader2, Mail, MessageCircle, Pencil } from 'lucide-react'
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

const OUTLINE = 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
const PRIMARY = 'bg-primary-600 text-white hover:bg-primary-700'
const BUTTON = 'h-10 px-4 whitespace-nowrap shrink-0 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:border disabled:border-gray-200 disabled:bg-gray-50 disabled:text-gray-400'

const Card = ({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) => (
  <section className="rounded-lg border border-gray-200 bg-white p-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h2 className="text-base font-semibold text-gray-900">{title}</h2>
      {actions}
    </div>
    {children}
  </section>
)

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-xs text-gray-500">{label}</dt>
    <dd className="mt-0.5 break-words text-sm text-gray-900">{children}</dd>
  </div>
)

const PriceLine = ({ label, amount, strong, className = '' }: { label: ReactNode; amount: ReactNode; strong?: boolean; className?: string }) => (
  <div className={`flex items-baseline justify-between gap-4 py-2 text-sm ${strong ? 'font-semibold text-gray-900' : 'text-gray-700'} ${className}`}>
    <span>{label}</span>
    <span className="shrink-0 tabular-nums">{amount}</span>
  </div>
)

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

      // Services with no price, and prices out of date: ask, as sending does.
      const response = await postAsking(answers => fetch(`/api/quotes/b2c/${quote.id}/generate-pdf${answersQuery(answers)}`), {
        gaps: error => dialog.confirm({ message: `${error} Make the PDF anyway?` }),
        expired: error => dialog.confirm({ message: `${error} ${EXPIRED_ASK}` }),
      })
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
          <Loader2 className="w-8 h-8 text-gray-400 animate-spin mx-auto mb-3" />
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

  const money = (value: unknown) => quoteMoney(value, quote.currency) ?? 'No price'
  const costBreakdownEntries = Object.entries(quote.cost_breakdown || {}).filter(([, value]) => value > 0)
  const trip = quote.itineraries
  const client = quote.clients
  // What matters most next: sending it, then, once accepted, booking it.
  const sendStyle = quote.status === 'accepted' ? OUTLINE : PRIMARY
  const dates = [
    quote.created_at && `Created ${formatDateOnly(quote.created_at)}${quote.agent_name ? ` by ${quote.agent_name} (AI agent)` : ''}`,
    quote.sent_at && `Sent ${formatDateOnly(quote.sent_at)}`,
    quote.viewed_at && `Viewed ${formatDateOnly(quote.viewed_at)}`,
    quote.valid_until && `Valid until ${formatDateOnly(quote.valid_until)}`,
  ].filter(Boolean).join(' · ')
  // Why the sending buttons are off, and where to put it right.
  const cannotSend = !client
    ? 'This quote has no client yet, so it cannot be sent by email or WhatsApp.'
    : !client.email && !client.phone
      ? 'This client has no email address or phone number, so the quote cannot be sent to them.'
      : null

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
      <div className="mx-auto max-w-7xl space-y-4 p-4 lg:p-6">
        <Link href="/quotes?tab=b2c" className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          B2C quotes
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold text-gray-900">{quote.quote_number}</h1>
              <StatusManager
                quoteId={quote.id}
                quoteType="b2c"
                currentStatus={quote.status}
                onStatusChange={fetchQuote}
              />
            </div>
            <p className="mt-2 text-sm text-gray-600">
              <span className="text-lg font-semibold tabular-nums text-gray-900">{money(quote.selling_price)}</span>
              {' '}· {party ?? `${money(quote.price_per_person)} per person`}
            </p>
            {dates && <p className="mt-0.5 text-sm text-gray-500">{dates}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/quotes/b2c/${quote.id}/edit`} className={`${BUTTON} ${OUTLINE}`}>
              <Pencil className="h-4 w-4" aria-hidden />
              Edit
            </Link>
            <button type="button" onClick={handleDownloadPDF} disabled={pdfGenerating} className={`${BUTTON} ${OUTLINE}`}>
              {pdfGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" aria-hidden />}
              {pdfGenerating ? 'Generating...' : 'Quote PDF'}
            </button>
            <button
              type="button" onClick={() => handleSendQuote('email')} disabled={sending || !client?.email} className={`${BUTTON} ${sendStyle}`}
              title={client?.email ? 'Send by email' : 'No email address for this client'}
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" aria-hidden />}
              Send Email
            </button>
            <button
              type="button" onClick={() => handleSendQuote('whatsapp')} disabled={sending || !client?.phone} className={`${BUTTON} ${sendStyle}`}
              title={client?.phone ? 'Send by WhatsApp' : 'No phone number for this client'}
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" aria-hidden />}
              WhatsApp
            </button>
            <ConvertToBookingButton quoteId={quote.id} quoteType="b2c" quoteNumber={quote.quote_number} status={quote.status} />
          </div>
        </div>

        {cannotSend && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
            <span>{cannotSend}</span>
            {client
              ? <Link href={`/clients/${client.id}/edit`} className="font-medium underline">Add it to the client</Link>
              : trip && <Link href={`/pricing-grid?itinerary=${trip.id}`} className="font-medium underline">Add the client in the Quote Builder</Link>}
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
          {/* The quote itself */}
          <div className="min-w-0 space-y-4 lg:col-span-2">
            {notInQuote.length > 0 && (
              <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <p className="font-semibold">The customer asked for this, and it is not in the quote</p>
                <ul className="mt-1 list-disc pl-5">
                  {notInQuote.map((i, n) => <li key={n}>{i.label}{i.why ? ` (${i.why})` : ''}</li>)}
                </ul>
                {trip && (
                  <Link href={`/pricing-grid?itinerary=${trip.id}`} className="inline-block mt-2 font-medium underline">Open it in the Quote Builder</Link>
                )}
              </div>
            )}

            {trip && (
              <Card
                title={trip.trip_name || 'Trip'}
                actions={
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium">
                    <Link href={`/pricing-grid?itinerary=${trip.id}`} className="text-primary-700 hover:underline">Open in Quote Builder</Link>
                    <Link href={`/itineraries/${trip.id}`} className="text-primary-700 hover:underline">View itinerary</Link>
                  </div>
                }
              >
                <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <Fact label="Starts">{trip.start_date ? formatDateOnly(trip.start_date) : 'Not set'}</Fact>
                  <Fact label="Length">{trip.total_days ? `${trip.total_days} ${trip.total_days === 1 ? 'day' : 'days'}` : 'Not set'}</Fact>
                  <Fact label="Travellers">
                    {party ?? `${trip.num_adults ?? quote.num_travelers} ${(trip.num_adults ?? quote.num_travelers) === 1 ? 'adult' : 'adults'}${(trip.num_children ?? 0) > 0 ? `, ${trip.num_children} ${trip.num_children === 1 ? 'child' : 'children'}` : ''}`}
                  </Fact>
                  <Fact label="Tier"><TierBadge tier={quote.tier} /></Fact>
                </dl>
                <p className="mt-4 text-xs text-gray-500">Itinerary {trip.itinerary_code}</p>
              </Card>
            )}

            {client && (
              <Card title="Client" actions={<Link href={`/clients/${client.id}`} className="text-sm font-medium text-primary-700 hover:underline">Open client</Link>}>
                <dl className="grid grid-cols-2 gap-4 sm:grid-cols-2">
                  <Fact label="Name">{client.full_name || 'Not given'}</Fact>
                  <Fact label="Nationality">{client.nationality || 'Not given'}</Fact>
                  <Fact label="Email">{client.email || 'Not given'}</Fact>
                  <Fact label="Phone">{client.phone || 'Not given'}</Fact>
                </dl>
              </Card>
            )}

            <Card title="Price">
              {costBreakdownEntries.length > 0 && (
                <div className="divide-y divide-gray-100 border-b border-gray-200">
                  {costBreakdownEntries.map(([key, value]) => (
                    <PriceLine key={key} label={<span className="capitalize">{key.replace(/_/g, ' ')}</span>} amount={money(value)} />
                  ))}
                </div>
              )}
              <PriceLine label="Total cost" amount={money(quote.total_cost)} />
              <PriceLine
                label={`Margin (${quote.margin_percent}%)`}
                amount={money(quote.selling_price + (sale?.discount ?? 0) - Number(quote.season_premium ?? 0) - quote.total_cost)}
              />
              {/* Seasonal premium (Settings → Seasonal Premiums), its own line */}
              {Number(quote.season_premium ?? 0) > 0 && (
                <PriceLine
                  label={`Seasonal premium${quote.season_name ? `: ${quote.season_name}` : ''} (${Number(quote.season_percent ?? 0)}%)`}
                  amount={money(quote.season_premium)}
                />
              )}
              {/* The sale (Settings → Sales and discounts), its own line */}
              {sale && (
                <PriceLine className="text-green-800" label={`Sale: ${sale.name}${sale.kind === 'percent' ? ` (${sale.value}%)` : ''}`} amount={`−${money(sale.discount)}`} />
              )}
              <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-gray-200 pt-3">
                <span className="text-base font-semibold text-gray-900">Selling price</span>
                <span className="text-xl font-semibold tabular-nums text-gray-900">{money(quote.selling_price)}</span>
              </div>
              {/* Per person: with children, what each traveller pays */}
              {priceRows ? priceRows.map((row, i) => (
                <PriceLine key={i} label={`${row.label}${row.count > 1 ? ` × ${row.count}` : ''}`} amount={rowPrice(row, money)} />
              )) : (
                <PriceLine label={`Per person (${quote.num_travelers} ${quote.num_travelers === 1 ? 'traveller' : 'travellers'})`} amount={money(quote.price_per_person)} />
              )}
            </Card>

            {versions && <QuoteVariantsCard quoteId={quote.id} group={versions.group} languages={versions.languages} levels={versions.levels} onPage={versions.onPage} />}

            {(quote.internal_notes || quote.client_notes) && (
              <Card title="Notes">
                <div className="space-y-3 text-sm text-gray-800">
                  {quote.internal_notes && (
                    <div>
                      <div className="text-xs text-gray-500">Internal, the client does not see it</div>
                      <p className="mt-0.5 whitespace-pre-line">{quote.internal_notes}</p>
                    </div>
                  )}
                  {quote.client_notes && (
                    <div>
                      <div className="text-xs text-gray-500">For the client</div>
                      <p className="mt-0.5 whitespace-pre-line">{quote.client_notes}</p>
                    </div>
                  )}
                </div>
              </Card>
            )}
          </div>

          {/* What the customer gets */}
          <div className="min-w-0 space-y-4">
            <QuotePageLinkCard quoteId={quote.id} refreshKey={linkRefresh} onLink={setPageUrl} />
            <QuoteLanguageCard quoteId={quote.id} refreshKey={storyVersion} />
            {trip?.id && <TripWritingCard quoteId={quote.id} onChanged={() => setStoryVersion(n => n + 1)} />}
            <QuoteSaleCard quoteId={quote.id} refreshKey={quote.status} onChanged={() => { setLinkRefresh(n => n + 1); void fetchQuote() }} />
          </div>
        </div>
      </div>
    </>
  )
}
