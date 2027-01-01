'use client'

import { use, useState, useEffect, useMemo } from 'react'
import { answersQuery, EXPIRED_ASK, postAsking } from '@/lib/quotes/post-asking'
import type { PriceTable } from '@/lib/quotes/price-table'
import { previewBeforeSend } from '@/lib/email/show-preview'
import { createClient } from '@/app/supabase'
import Link from 'next/link'
import PricingTable from '@/components/quotes/PricingTable'
import StatusManager from '@/components/quotes/StatusManager'
import { BUTTON, Card, Fact, OUTLINE, PriceLine, PRIMARY } from '@/components/quotes/QuotePageParts'
import { AlertCircle, ArrowLeft, Download, Loader2, Mail, MessageCircle, Pencil } from 'lucide-react'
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
import { TierBadge, VocabLabel } from '@/components/vocabulary'
import { useQuoteWords } from '@/components/quotes/useQuoteWords'
import { pricedSizes } from '@/lib/quotes/price-table'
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

// params is a Promise in a client page (Next 15+): reading params.id
// directly gave undefined, and the page asked for quote "undefined".
export default function B2BQuoteDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise)
  const supabase = createClient()
  const dialog = useConfirmDialog()
  const { t, tn, day, amount, say } = useQuoteWords()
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
        tn(completeness.gaps.length, { one: '{count} service in this quote has no price', other: '{count} services in this quote have no price' }) + ':\n\n' +
          completeness.gaps
            .slice(0, 5)
            .map(g => `• ${g.day ? `${t('Day {n}', { n: g.day })}: ` : ''}${g.name} — ${t(g.issue)}`)
            .join('\n') +
          (completeness.gaps.length > 5 ? `\n• …${t('and {count} more', { count: completeness.gaps.length - 5 })}` : '') +
          `\n\n${t('Make the PDF anyway?')}`
      )
      if (!allowIncomplete) return
    }

    try {
      setPdfGenerating(true)

      const response = await postAsking(answers => fetch(`/api/quotes/b2b/${quote.id}/generate-pdf${answersQuery(answers)}`), {
        gaps: (error, data) => dialog.confirm({ message: `${say(error, data)} ${t('Make the PDF anyway?')}` }),
        expired: (error, data) => dialog.confirm({ message: `${say(error, data)} ${t(EXPIRED_ASK)}` }),
      }, allowIncomplete ? { allow_incomplete: true } : {})
      if (!response) return

      if (!response.ok) {
        // The route returns real reasons (e.g. 'Quote not found') — show
        // them instead of a generic failure (A-item 18).
        const body = await response.json().catch(() => ({}))
        throw new Error(t(body.error || 'Failed to generate PDF'))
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
      showToast('error', t('Error generating PDF: {message}', { message: t(err.message) }))
    } finally {
      setPdfGenerating(false)
    }
  }

  const handleSendQuote = async (method: 'email' | 'whatsapp' = 'email') => {
    if (method === 'email') {
      if (!quote || !quote.b2b_partners?.email) {
        showToast('error', t('Cannot send rate sheet: No partner email address found'))
        return
      }

      try {
        setSending(true)
        if (!(await previewBeforeSend(`/api/quotes/b2b/${quote.id}/send`, { allow_incomplete: true }))) return

        // Unpriced services: ask, then send anyway only if confirmed.
        const sent = await postQuoteSend(`/api/quotes/b2b/${quote.id}/send`, (message) => dialog.confirm({ message }), {}, undefined, say)
        if (sent.cancelled) return
        const { response, data } = sent

        if (!response.ok) {
          throw new Error(t(data.error || 'Failed to send rate sheet'))
        }

        showToast('success', t('Rate sheet sent by email to {to}.', { to: data.email ?? '' }))

        // Refresh quote data to update status
        await fetchQuote()
      } catch (err: any) {
        showToast('error', t('Error sending rate sheet: {message}', { message: t(err.message) }))
      } finally {
        setSending(false)
      }
    } else {
      // WhatsApp
      if (!quote || !quote.b2b_partners?.phone) {
        showToast('error', t('Cannot send rate sheet: No partner phone number found'))
        return
      }

      const recipientName = quote.b2b_partners.contact_name || quote.b2b_partners.company_name
      const confirmed = await dialog.confirm({
        message: t('Send this rate sheet to {name} by WhatsApp at {phone}?', { name: recipientName, phone: quote.b2b_partners.phone })
      })

      if (!confirmed) return

      try {
        setSending(true)

        // Unpriced services: ask, then send anyway only if confirmed.
        const sent = await postQuoteSend(`/api/quotes/b2b/${quote.id}/send-whatsapp`, (message) => dialog.confirm({ message }), {}, undefined, say)
        if (sent.cancelled) return
        const { response, data } = sent

        if (!response.ok) {
          throw new Error(t(data.error || 'Failed to send rate sheet'))
        }

        showToast('success', `${t('Rate sheet sent by WhatsApp to {to}.', { to: data.phone ?? '' })}${data.warning ? `

${t(data.warning)}` : ''}`)

        // Refresh quote data to update status
        await fetchQuote()
      } catch (err: any) {
        showToast('error', t('Error sending rate sheet via WhatsApp: {message}', { message: t(err.message) }))
      } finally {
        setSending(false)
      }
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-gray-400 animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">{t('Loading quote...')}</p>
        </div>
      </div>
    )
  }

  if (error || !quote) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 max-w-md">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-red-800 text-center mb-2">{t('Quote Not Found')}</h3>
          <p className="text-sm text-red-600 text-center mb-4">{error || t('This quote does not exist.')}</p>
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

  const money = (value: unknown) => amount(value, quote.currency) ?? t('No price')
  const partner = quote.b2b_partners
  const trip = quote.itineraries
  // What matters most next: sending it, then, once accepted, booking it.
  const sendStyle = quote.status === 'accepted' ? OUTLINE : PRIMARY
  const dates = [
    quote.created_at && (quote.agent_name ? t('Created {date} by {name} (AI agent)', { date: day(quote.created_at), name: quote.agent_name }) : t('Created {date}', { date: day(quote.created_at) })),
    quote.valid_from && t('Valid from {date}', { date: day(quote.valid_from) }),
    quote.valid_until && t('Valid until {date}', { date: day(quote.valid_until) }),
  ].filter(Boolean).join(' · ')
  const prices = pricedSizes(quote.pricing_table).map(n => quote.pricing_table[n].pp)
  const lowest = Math.min(...prices), highest = Math.max(...prices)
  // Why the sending buttons are off, and where to put it right.
  const cannotSend = !partner
    ? t('This quote has no partner, so it cannot be sent by email or WhatsApp.')
    : !partner.email && !partner.phone
      ? t('This partner has no email address or phone number, so the quote cannot be sent to them.')
      : null
  const costs = [
    { title: t('For each person, in a double room'), lines: [
      { label: t('Accommodation, per night'), value: quote.ppd_accommodation },
      { label: t('Cruise, per night'), value: quote.ppd_cruise },
      { label: t('Single supplement'), value: quote.single_supplement },
    ] },
    { title: t('For each person'), lines: [
      { label: t('Entrance fees'), value: quote.pp_entrance_fees },
      { label: t('Meals'), value: quote.pp_meals },
      { label: t('Tips'), value: quote.pp_tips },
      { label: t('Domestic flights'), value: quote.pp_domestic_flights },
    ] },
    { title: t('Fixed, for the whole trip'), lines: [
      { label: t('Transportation'), value: quote.fixed_transport },
      { label: t('Guide'), value: quote.fixed_guide },
      { label: t('Other'), value: quote.fixed_other },
    ] },
    { title: t('Tour leader, shared by the paying travellers'), lines: [
      { label: t('Tour leader'), value: quote.tour_leader_included ? quote.tour_leader_cost : null },
    ] },
  ].map(g => ({ ...g, lines: g.lines.filter(l => Number(l.value) > 0) })).filter(g => g.lines.length > 0)

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 lg:p-6">
      <Link href="/quotes?tab=b2b" className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {t('B2B quotes')}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-gray-900">{quote.quote_number}</h1>
            <StatusManager
              quoteId={quote.id}
              quoteType="b2b"
              currentStatus={quote.status}
              onStatusChange={fetchQuote}
            />
          </div>
          {prices.length > 0 && (
            <p className="mt-2 text-sm text-gray-600">
              <span className="text-lg font-semibold tabular-nums text-gray-900">
                {lowest === highest ? money(lowest) : t('{low} to {high}', { low: money(lowest), high: money(highest) })}
              </span>
              {' '}{lowest === highest ? t('per person') : t('per person, by group size')}
            </p>
          )}
          {dates && <p className="mt-0.5 text-sm text-gray-500">{dates}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/quotes/b2b/${quote.id}/edit`} className={`${BUTTON} ${OUTLINE}`}>
            <Pencil className="h-4 w-4" aria-hidden />
            {t('Edit')}
          </Link>
          <button type="button" onClick={handleDownloadPDF} disabled={pdfGenerating} className={`${BUTTON} ${OUTLINE}`}>
            {pdfGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" aria-hidden />}
            {pdfGenerating ? t('Generating...') : t('Quote PDF')}
          </button>
          <button
            type="button" onClick={() => handleSendQuote('email')} disabled={sending || !partner?.email} className={`${BUTTON} ${sendStyle}`}
            title={partner?.email ? t('Send by email') : t('No email address for this partner')}
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" aria-hidden />}
            {t('Send Email')}
          </button>
          <button
            type="button" onClick={() => handleSendQuote('whatsapp')} disabled={sending || !partner?.phone} className={`${BUTTON} ${sendStyle}`}
            title={partner?.phone ? t('Send by WhatsApp') : t('No phone number for this partner')}
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" aria-hidden />}
            WhatsApp
          </button>
          <ConvertToBookingButton quoteId={quote.id} quoteType="b2b" quoteNumber={quote.quote_number} status={quote.status} />
        </div>
      </div>

      {cannotSend && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <span>{cannotSend}</span>
          {partner && <Link href="/b2b/partners" className="font-medium underline">{t('Add it to the partner')}</Link>}
        </div>
      )}

      {/* What this quote could not price. The PDF and the booking refuse it
          until an operator says otherwise, so it is said plainly here. */}
      {!completeness.complete && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="flex items-center gap-2 font-semibold">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
            {tn(completeness.gaps.length, { one: '{count} service in this quote has no price', other: '{count} services in this quote have no price' })}
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-11">
            {completeness.gaps.slice(0, 8).map((gap, i) => (
              <li key={i}>
                {gap.day ? <span className="font-medium">{t('Day {n}', { n: gap.day })}: </span> : null}
                {gap.name} — {t(gap.issue)}
              </li>
            ))}
            {completeness.gaps.length > 8 && <li>…{t('and {count} more', { count: completeness.gaps.length - 8 })}</li>}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        {/* The prices, and what is behind them */}
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <PricingTable pricingTable={quote.pricing_table} currency={quote.currency} tourLeaderIncluded={quote.tour_leader_included} />

          {/* The saved lines, by day, so the services a partner is quoted for
              can be checked against the programme. */}
          {savedLines.length > 0 && (
            <Card title={t('Services in this quote')}>
              <div className="space-y-3">
                {groupByDay(savedLines, l => l.day_number).map(group => (
                  <DayBandBlock key={group.day ?? 'whole-trip'} day={group.day}>
                    {group.lines.map((line, idx) => (
                      <div key={idx} className="flex items-start justify-between gap-4 px-2 py-0.5 text-sm">
                        <span className={line.unpriced ? 'text-red-700' : 'text-gray-700'}>
                          {line.service_name}
                          {line.unpriced && line.issue && <span className="block text-xs">{t(line.issue)}</span>}
                        </span>
                        {line.unpriced
                          ? <span className="shrink-0 text-xs font-medium text-red-700">{t('No rate')}</span>
                          : <span className="shrink-0 tabular-nums text-gray-900">{money(line.line_total ?? 0)}</span>}
                      </div>
                    ))}
                  </DayBandBlock>
                ))}
              </div>
            </Card>
          )}

          {costs.length > 0 && (
            <Card title={t('Cost breakdown')}>
              <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
                {costs.map(g => (
                  <div key={g.title}>
                    <h3 className="text-xs font-medium text-gray-500">{g.title}</h3>
                    <div className="divide-y divide-gray-100">
                      {g.lines.map(l => <PriceLine key={l.label} label={l.label} amount={money(l.value)} />)}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {quote.terms_and_conditions && (
            <Card title={t('Terms and conditions')}>
              <p className="whitespace-pre-wrap text-sm text-gray-700">{quote.terms_and_conditions}</p>
            </Card>
          )}
        </div>

        {/* Who and what it is for */}
        <div className="min-w-0 space-y-4">
          {partner && (
            <Card title={partner.company_name} actions={<Link href="/b2b/partners" className="text-sm font-medium text-primary-700 hover:underline">{t('Partners')}</Link>}>
              <dl className="grid grid-cols-2 gap-3">
                <Fact label={t('Contact')}>{partner.contact_name || t('Not given')}</Fact>
                <Fact label={t('Country')}>{partner.country || t('Not given')}</Fact>
                <Fact label={t('Email')}>{partner.email || t('Not given')}</Fact>
                <Fact label={t('Phone')}>{partner.phone || t('Not given')}</Fact>
                <Fact label={t('Partner code')}>{partner.partner_code}</Fact>
              </dl>
            </Card>
          )}

          <Card title={trip ? trip.trip_name || t('Trip') : t('This quote')}>
            <dl className="grid grid-cols-2 gap-3">
              {trip && <Fact label={t('Starts')}>{trip.start_date ? day(trip.start_date) : t('Not set')}</Fact>}
              {trip && <Fact label={t('Length')}>{trip.total_days ? tn(trip.total_days, { one: '{count} day', other: '{count} days' }) : t('Not set')}</Fact>}
              <Fact label={t('Tier')}><TierBadge tier={quote.tier} /></Fact>
              {quote.season && <Fact label={t('Season')}>{quote.season}</Fact>}
              {quote.tour_leader_included && <Fact label={t('Tour leader')}>{t('Included, one extra person')}</Fact>}
              {quote.guide_mode === 'throughout' && (
                <Fact label={t('Guide')}>{t('With the group all the way')}{quote.guide_grade ? <>, <VocabLabel kind="guide_grade" value={quote.guide_grade} /></> : null}</Fact>
              )}
              {trip && <Fact label={t('Itinerary')}>{trip.itinerary_code}</Fact>}
            </dl>
            {trip && (
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
                <Link href={`/pricing-grid?itinerary=${trip.id}`} className="text-primary-700 hover:underline">{t('Open in Quote Builder')}</Link>
                <Link href={`/itineraries/${trip.id}`} className="text-primary-700 hover:underline">{t('View itinerary')}</Link>
              </div>
            )}
          </Card>

          {/* The client and notes entered on the calculator's Save Quote. */}
          {(quote.client_name || quote.client_email || quote.client_phone || quote.client_nationality || quote.notes) && (
            <Card title={<>{t('Client & Notes')}</>}>
              <dl className="grid grid-cols-2 gap-3">
                {quote.client_name && <Fact label={t('Client')}>{quote.client_name}</Fact>}
                {quote.client_nationality && <Fact label={t('Nationality')}>{quote.client_nationality}</Fact>}
                {quote.client_email && <Fact label={t('Email')}>{quote.client_email}</Fact>}
                {quote.client_phone && <Fact label={t('Phone')}>{quote.client_phone}</Fact>}
              </dl>
              {quote.notes && <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700">{quote.notes}</p>}
            </Card>
          )}

          {quote.internal_notes && (
            <Card title={t('Internal notes')}>
              <p className="whitespace-pre-wrap text-sm text-gray-700">{quote.internal_notes}</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
