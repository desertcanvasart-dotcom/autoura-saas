'use client'

import type { PortalLine } from '@/lib/supplier-portal'
import type { SupplierView } from '@/lib/supplier-reply-link'
import { OWED_LABEL } from '@/lib/supplier-owed'
import { agencyDateTime } from '@/lib/agency-time'
import type { SupplierAgencyData } from '@/lib/supplier-page-data'
import ReplyButtons from '@/app/reply/[token]/ReplyButtons'
import DaysOffEditor from '@/components/DaysOffEditor'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { formatAmount } from '@/lib/i18n/format'

// One agency's bookings for a supplier: to answer, upcoming, days off, done,
// what they're owed. Shared by the per-agency page (2A) and the signed-in
// inbox (2B); only the endpoints the buttons post to differ.

function asView(l: PortalLine, operatorName: string, supplierName: string): SupplierView {
  return {
    operatorName, supplierName, service: l.service, serviceDate: l.date, serviceTime: l.time, pickup: l.pickup, dropoff: l.dropoff,
    guests: l.guests, clientName: l.clientName, status: l.status, replyBy: l.replyBy, assign: l.assign,
    plate: l.plate, guideName: l.guideName, guidePhone: l.guidePhone, driverNote: l.driverNote,
  }
}

export default function SupplierAgencyView({
  data,
  answerUrl,
  daysOffUrl,
  daysOffBody,
}: {
  data: SupplierAgencyData
  /** Where a tap on a line posts, with {line} for the line's id. */
  answerUrl: string
  daysOffUrl: string
  /** Added to every days-off request (the inbox names the agency). */
  daysOffBody?: Record<string, unknown>
}) {
  const { t, date, language, locale } = useI18n()
  const { operatorName, supplierName, sections, daysOff, owed } = data
  const day = (d: string, weekday?: 'short') => date(`${d}T00:00:00Z`, { weekday, day: 'numeric', month: 'short', timeZone: 'UTC' })
  const when = (l: PortalLine) => (l.date ? `${day(l.date, 'short')}${l.time ? ` · ${l.time}` : ''}` : null)
  const money = (amount: number, currency: string) => language === 'en'
    ? `${currency} ${amount.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : formatAmount(amount, currency, language)

  const card = (l: PortalLine, answerable: boolean) => (
    <li key={l.id} className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
      <div>
        <p className="font-semibold text-gray-900">{t(l.service)}</p>
        <p className="text-sm text-gray-600">{when(l) ?? t('Date to be confirmed')}</p>
        <div className="mt-1 text-sm text-gray-700 space-y-0.5">
          {l.pickup && <p>{t('Pickup: {place}', { place: l.pickup })}</p>}
          {l.dropoff && <p>{t('Drop-off: {place}', { place: l.dropoff })}</p>}
          {l.guests && <p>{t('Guests: {count}', { count: l.guests })}</p>}
          {l.clientName && <p>{t('Client: {name}', { name: l.clientName })}</p>}
          {l.status === 'requested' && l.replyBy && (
            <p className="text-amber-700">{t('Please answer by {when}', { when: agencyDateTime(l.replyBy, data.timeZone, locale) })}</p>
          )}
          {!answerable && (l.plate || l.guideName) && <p>{l.plate ? t('Car: {plate}', { plate: l.plate }) : t('Guide: {name}', { name: l.guideName ?? '' })}{l.driverNote ? ` · ${t('Driver: {name}', { name: l.driverNote })}` : ''}</p>}
        </div>
      </div>
      {answerable && <ReplyButtons token="" view={asView(l, operatorName, supplierName)} endpoint={answerUrl.replace('{line}', l.id)} />}
    </li>
  )

  const section = (title: string, list: PortalLine[], answerable: boolean, empty: string) => (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">{title} ({list.length})</h2>
      {list.length === 0 ? <p className="text-sm text-gray-500">{empty}</p> : <ul className="space-y-3">{list.map(l => card(l, answerable))}</ul>}
    </section>
  )

  return (
    <div className="space-y-8">
      {section(t('To answer'), sections.requests, true, t('No requests waiting — thank you.'))}
      {section(t('Upcoming', undefined, 'jobs'), sections.upcoming, true, t('Nothing booked yet.'))}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">{t('Days you can’t work')}</h2>
        <p className="text-sm text-gray-600">{t('Mark them here and {name} will see it before asking you.', { name: operatorName })}</p>
        <DaysOffEditor url={daysOffUrl} who="supplier" initial={daysOff} extraBody={daysOffBody} />
      </section>
      {section(t('Done', undefined, 'jobs'), sections.done, false, t('Nothing in the last two months.'))}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">{t('What you’re owed')}</h2>
        {owed.unpaid.length > 0 && (
          <p className="rounded-xl bg-white border border-gray-200 px-4 py-3 text-sm text-gray-900">
            {t('Not yet paid:')} <span className="font-semibold">{owed.unpaid.map(u => money(u.amount, u.currency)).join(' + ')}</span>
          </p>
        )}
        {owed.items.length === 0 ? <p className="text-sm text-gray-500">{t('Nothing recorded yet.')}</p> : (
          <ul className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 text-sm">
            {owed.items.map(o => (
              <li key={o.id} className="px-4 py-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-gray-900 truncate">{t(o.service)}</p>
                  <p className="text-xs text-gray-500">
                    {o.date ? day(o.date) : ''}
                    {' · '}{o.paidOn ? t('{state} on {day}', { state: t(OWED_LABEL[o.state]), day: day(o.paidOn) }) : t(OWED_LABEL[o.state])}
                  </p>
                </div>
                <span className={`flex-shrink-0 font-medium ${o.state === 'paid' ? 'text-green-700' : 'text-gray-900'}`}>{money(o.amount, o.currency)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-gray-500">{t('Questions about a payment? Contact {name}.', { name: operatorName })}</p>
      </section>
    </div>
  )
}
