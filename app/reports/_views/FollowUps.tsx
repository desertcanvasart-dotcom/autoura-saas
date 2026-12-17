'use client'

// Whether following up brings silent customers back (docs/plans/
// ENQUIRY-AGENT.md, stage C). Nothing is shown where the sales board is off.

import type { FollowUpReport, Group } from '@/lib/sales/follow-ups'
import { longDay, percent, Section } from './parts'
import type { Report } from './useReport'

export type Silent = FollowUpReport & { since: string | null; toWrite: Array<{ clientId: string; name: string; silentSince: string }> }

const Share = ({ n, of }: { n: number; of: number }) => (of ? <span className="block text-xs text-gray-500 sm:inline sm:ml-1">{percent(n, of)}</span> : null)
const pad = '!px-1 sm:!px-3'
const th = `${pad} py-2 text-xs font-medium text-gray-500`
const rowsOf = (d: Silent): Array<[string, Group]> => [['You wrote again', d.followed], ['Nobody wrote again', d.notFollowed]]
const waitingOf = (d: Silent) => d.followed.waiting + d.notFollowed.waiting

export default function FollowUps({ report }: { report: Report<Silent> }) {
  return (
    <Section id="follow-ups" title="When customers go silent" report={report}
      note={<>Requests where the customer did not answer for 3 days, counted once, and whether they answered in the next 14 days.{report.data?.since ? ` Since ${longDay(report.data.since)}, when the board’s records begin.` : ''}</>}>
      {data => data.followed.requests + data.notFollowed.requests === 0 ? <p className="text-sm text-gray-500">Nobody went silent in this period.</p> : (
        <>
          <table className="w-full text-sm mt-2">
            <thead>
              <tr className="border-b border-gray-200">
                <th className={`${th} text-left`}>After 3 days</th>
                <th className={`${th} text-right`}>Requests</th>
                <th className={`${th} text-right`}>Answered</th>
                <th className={`${th} text-right`}>Booked</th>
              </tr>
            </thead>
            <tbody>
              {rowsOf(data).map(([label, g]) => (
                <tr key={label} className="border-b border-gray-100 last:border-0 tabular-nums text-gray-900">
                  <td className={`${pad} py-2`}>{label}</td>
                  <td className={`${pad} py-2 text-right`}>{g.requests}</td>
                  <td className={`${pad} py-2 text-right`}>{g.answered}<Share n={g.answered} of={g.requests} /></td>
                  <td className={`${pad} py-2 text-right`}>{g.booked}<Share n={g.booked} of={g.requests} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-gray-500 mt-2">
            {data.byAgent.requests > 0 && `An AI agent prepared ${data.byAgent.requests} of these follow-ups: ${data.byAgent.answered} answered, ${data.byAgent.booked} booked. `}
            {waitingOf(data) > 0 && `${waitingOf(data)} went silent or got a follow-up less than 14 days ago, so the figures can rise. `}
            People often write again to the customers most likely to book, so part of the difference may come from that.
          </p>
        </>
      )}
    </Section>
  )
}
