'use client'

// How far requests get, and why they are lost (docs/plans/SALES-BOARD.md,
// stage C). Nothing is shown where the sales board is off.

import Link from 'next/link'
import { useVocabulary } from '@/hooks/useVocabulary'
import type { SalesReport, Step } from '@/lib/sales/funnel'
import { BarRow, longDay, percent, Section } from './parts'
import type { Report } from './useReport'

export type Sales = SalesReport & { since: string | null }

const STEP: Record<Step, string> = { asked: 'Asked', answered: 'Answered', quoted: 'Got a price', booked: 'Booked', deposit: 'Paid deposit' }

export default function SalesFunnel({ report }: { report: Report<Sales> }) {
  const { labelFor } = useVocabulary('lost_reason')
  return (
    <Section id="sales-funnel" title="From request to booking" report={report}
      action={<Link href="/sales-board" className="text-sm text-primary-700 hover:underline whitespace-nowrap">Sales board</Link>}>
      {data => {
        const asked = data.steps[0].count
        return (
          <>
            {asked === 0 ? <p className="text-sm text-gray-500">No requests in this period.</p> : (
              <ul>{data.steps.map(s => <BarRow key={s.step} label={STEP[s.step]} value={s.count} of={asked}
                figure={s.step === 'asked' ? s.count : <>{s.count} <span className="text-gray-500">· {percent(s.count, asked)}</span></>} />)}</ul>
            )}
            <h3 className="text-sm font-medium text-gray-900 mt-4">Why they were lost</h3>
            {data.lost.total === 0 ? <p className="text-sm text-gray-500 mt-1">Nothing was closed as lost in this period.</p> : (
              <ul className="mt-1">
                {data.lost.reasons.map(r => (
                  <li key={r.reason} className="flex items-baseline justify-between gap-3 py-1 text-sm text-gray-900">
                    <span>{labelFor(r.reason)}{r.quoted > 0 && <span className="text-xs text-gray-500"> · {r.quoted} had a price</span>}</span>
                    <span className="tabular-nums">{r.count}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-gray-500 mt-3">
              {data.since && `Since ${longDay(data.since)}, when the board’s records begin. `}
              {data.stillOpen > 0 && `${data.stillOpen} still open, so these can rise. `}
              {data.notEnquiries > 0 && `${data.notEnquiries} marked “Not an enquiry” left out. `}
              Prices given outside Autoura count once marked “Quoted by message”.
            </p>
          </>
        )
      }}
    </Section>
  )
}
