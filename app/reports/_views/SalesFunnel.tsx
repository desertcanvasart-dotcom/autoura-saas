'use client'

// How far requests get, and why they are lost (docs/plans/SALES-BOARD.md,
// stage C). Nothing is shown where the sales board is off.

import { useReportWords } from '@/components/reports/useReportWords'
import { msg } from '@/lib/i18n/core'
import Link from 'next/link'
import { useVocabulary } from '@/hooks/useVocabulary'
import type { SalesReport, Step } from '@/lib/sales/funnel'
import { BarRow, Section } from './parts'
import type { Report } from './useReport'

export type Sales = SalesReport & { since: string | null }

const STEP: Record<Step, string> = { asked: msg('Asked'), answered: msg('Answered'), quoted: msg('Got a price'), booked: msg('Booked'), deposit: msg('Paid deposit') }

export default function SalesFunnel({ report }: { report: Report<Sales> }) {
  const { t, longDay, share } = useReportWords()
  const { labelFor } = useVocabulary('lost_reason')
  return (
    <Section id="sales-funnel" title={t('From request to booking')} report={report}
      action={<Link href="/sales-board" className="text-sm text-primary-700 hover:underline whitespace-nowrap">{t('Sales board')}</Link>}>
      {data => {
        const asked = data.steps[0].count
        return (
          <>
            {asked === 0 ? <p className="text-sm text-gray-500">{t('No requests in this period.')}</p> : (
              <ul>{data.steps.map(s => <BarRow key={s.step} label={t(STEP[s.step], undefined, 'funnel')} value={s.count} of={asked}
                figure={s.step === 'asked' ? s.count : <>{s.count} <span className="text-gray-500">· {share(s.count, asked)}</span></>} />)}</ul>
            )}
            <h3 className="text-sm font-medium text-gray-900 mt-4">{t('Why they were lost')}</h3>
            {data.lost.total === 0 ? <p className="text-sm text-gray-500 mt-1">{t('Nothing was closed as lost in this period.')}</p> : (
              <ul className="mt-1">
                {data.lost.reasons.map(r => (
                  <li key={r.reason} className="flex items-baseline justify-between gap-3 py-1 text-sm text-gray-900">
                    <span>{labelFor(r.reason)}{r.quoted > 0 && <span className="text-xs text-gray-500"> · {t('{count} had a price', { count: r.quoted })}</span>}</span>
                    <span className="tabular-nums">{r.count}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-gray-500 mt-3">
              {data.since && `${t('Since {date}, when the board’s records begin.', { date: longDay(data.since) })} `}
              {data.stillOpen > 0 && `${t('{count} still open, so these can rise.', { count: data.stillOpen })} `}
              {data.notEnquiries > 0 && `${t('{count} marked “Not an enquiry” left out.', { count: data.notEnquiries })} `}
              {t('Prices given outside Autoura count once marked “Quoted by message”.')}
            </p>
          </>
        )
      }}
    </Section>
  )
}
