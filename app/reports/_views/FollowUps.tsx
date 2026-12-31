'use client'

// Whether following up brings silent customers back (docs/plans/
// ENQUIRY-AGENT.md, stage C). Nothing is shown where the sales board is off.

import { useReportWords } from '@/components/reports/useReportWords'
import { msg } from '@/lib/i18n/core'
import type { FollowUpReport, Group } from '@/lib/sales/follow-ups'
import { Section } from './parts'
import type { Report } from './useReport'

export type Silent = FollowUpReport & { since: string | null; toWrite: Array<{ clientId: string; name: string; silentSince: string }> }

const Share = ({ n, of }: { n: number; of: number }) => {
  const { share } = useReportWords()
  return of ? <span className="block text-xs text-gray-500 sm:inline sm:ml-1">{share(n, of)}</span> : null
}
const pad = '!px-1 sm:!px-3'
const th = `${pad} py-2 text-xs font-medium text-gray-500`
const rowsOf = (d: Silent): Array<[string, Group]> => [[msg('You wrote again'), d.followed], [msg('Nobody wrote again'), d.notFollowed]]
const waitingOf = (d: Silent) => d.followed.waiting + d.notFollowed.waiting

export default function FollowUps({ report }: { report: Report<Silent> }) {
  const { t, longDay } = useReportWords()
  return (
    <Section id="follow-ups" title={t('When customers go silent')} report={report}
      note={<>{t('Requests where the customer did not answer for 3 days, counted once, and whether they answered in the next 14 days.')}{report.data?.since ? ` ${t('Since {date}, when the board’s records begin.', { date: longDay(report.data.since) })}` : ''}</>}>
      {data => data.followed.requests + data.notFollowed.requests === 0 ? <p className="text-sm text-gray-500">{t('Nobody went silent in this period.')}</p> : (
        <>
          <div className="overflow-x-auto"><table className="w-full text-sm mt-2">
            <thead>
              <tr className="border-b border-gray-200">
                <th className={`${th} text-left`}>{t('After 3 days')}</th>
                <th className={`${th} text-right`}>{t('Requests')}</th>
                <th className={`${th} text-right`}>{t('Answered', undefined, 'customers')}</th>
                <th className={`${th} text-right`}>{t('Booked', undefined, 'customers')}</th>
              </tr>
            </thead>
            <tbody>
              {rowsOf(data).map(([label, g]) => (
                <tr key={label} className="border-b border-gray-100 last:border-0 tabular-nums text-gray-900">
                  <td className={`${pad} py-2`}>{t(label)}</td>
                  <td className={`${pad} py-2 text-right`}>{g.requests}</td>
                  <td className={`${pad} py-2 text-right`}>{g.answered}<Share n={g.answered} of={g.requests} /></td>
                  <td className={`${pad} py-2 text-right`}>{g.booked}<Share n={g.booked} of={g.requests} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
          <p className="text-xs text-gray-500 mt-2">
            {data.byAgent.requests > 0 && `${t('An AI agent prepared {count} of these follow-ups: {answered} answered, {booked} booked.', { count: data.byAgent.requests, answered: data.byAgent.answered, booked: data.byAgent.booked })} `}
            {waitingOf(data) > 0 && `${t('{count} went silent or got a follow-up less than 14 days ago, so the figures can rise.', { count: waitingOf(data) })} `}
            {t('People often write again to the customers most likely to book, so part of the difference may come from that.')}
          </p>
        </>
      )}
    </Section>
  )
}
