'use client'

// Whether writing to past clients brings them back (docs/plans/
// PAST-CLIENT-AGENT.md, stage C).

import Link from 'next/link'
import type { PastClientResults, ResultGroup } from '@/lib/past-clients-results'
import { percent, Section } from './parts'
import type { Report } from './useReport'

const Share = ({ n, of }: { n: number; of: number }) => (of ? <span className="block text-xs text-gray-500 sm:inline sm:ml-1">{percent(n, of)}</span> : null)
const pad = '!px-1 sm:!px-3'
const th = `${pad} py-2 text-xs font-medium text-gray-500`
const COLUMNS: Array<[keyof ResultGroup, string]> = [['answered', 'Answered'], ['enquired', 'Asked for a trip'], ['booked', 'Booked']]

export default function PastClients({ report }: { report: Report<PastClientResults> }) {
  return (
    <Section id="past-clients" title="Past clients written to" report={report}
      note={<>Past clients you wrote to in this period about a new trip, and what followed: an answer within 30 days, a new request, a booking.</>}>
      {data => data.all.written === 0 ? (
        <p className="text-sm text-gray-500">Nobody was written to in this period. <Link href="/clients/past" className="text-primary-600 hover:underline">See who is due</Link></p>
      ) : (
        <>
          <table className="w-full text-sm mt-2">
            <thead>
              <tr className="border-b border-gray-200">
                <th className={`${th} text-left`}>Written to</th>
                {COLUMNS.map(([, label]) => <th key={label} className={`${th} text-right`}>{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {([['Everyone', data.all], ['By an AI agent', data.byAgent]] as const).filter(([, g]) => g.written > 0).map(([label, g]) => (
                <tr key={label} className="border-b border-gray-100 last:border-0 tabular-nums text-gray-900">
                  <td className={`${pad} py-2`}>{label} <span className="text-gray-500">({g.written})</span></td>
                  {COLUMNS.map(([k]) => <td key={k} className={`${pad} py-2 text-right`}>{g[k]}<Share n={g[k]} of={g.written} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-gray-500 mt-2">
            {data.all.stopped > 0 && `${data.all.stopped} asked not to be written to again. `}
            {data.all.waiting > 0 && `${data.all.waiting} were written to less than 30 days ago and have not answered yet, so the figures can rise. `}
            A request or booking up to 6 months later is counted.
          </p>
        </>
      )}
    </Section>
  )
}
