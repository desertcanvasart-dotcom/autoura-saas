'use client'

// How fast new leads are answered (docs/plans/SALES-BOARD.md, stage A).

import { formatWait, type ReplyFigures, type ReplySummary } from '@/lib/reports/reply-times'
import { Section, shortDay } from './parts'
import type { Report } from './useReport'

const SOURCE: Record<string, string> = { website: 'Website', email: 'Email', whatsapp: 'WhatsApp', concierge: 'AI Concierge' }
export const sourceLabel = (s: string) => SOURCE[s] ?? s
const th = '!px-1.5 sm:!px-3 py-2 text-right text-xs font-medium text-gray-500'
const td = '!px-1.5 sm:!px-3 py-2 text-right text-gray-900 whitespace-nowrap'

function Figures({ head, rows }: { head: string; rows: Array<ReplyFigures & { key: string; label: string }> }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-gray-200">
          <th className={`${th} !text-left`}>{head}</th><th className={th}>Leads</th><th className={th}>Not answered</th><th className={th}>Typical reply</th><th className={th}>In 2 hours</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.key} className="border-b border-gray-100 last:border-0 tabular-nums">
            <td className={`${td} !text-left`}>{r.label}</td>
            <td className={td}>{r.leads}</td>
            <td className={`${td} ${r.unanswered ? 'font-medium text-red-700' : ''}`}>{r.unanswered}</td>
            <td className={td}>{formatWait(r.medianMinutes)}</td>
            <td className={td}>{r.fastPercent == null ? '—' : `${r.fastPercent}%`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function ReplyTimes({ report }: { report: Report<ReplySummary> }) {
  return (
    <Section id="reply-times" title="Reply speed" report={report}
      note="From a new lead’s first message to our first reply in Autoura, nights included. People we wrote to first are not counted.">
      {data => data.total.leads === 0 ? <p className="text-sm text-gray-500">No new leads in this period.</p> : (
        <>
          <Figures head="Source" rows={data.bySource.map(s => ({ ...s, key: s.source, label: sourceLabel(s.source) }))} />
          <details className="mt-2">
            <summary className="text-sm text-primary-700 cursor-pointer hover:underline">Week by week</summary>
            <div className="max-h-72 overflow-y-auto mt-1">
              <Figures head="Week of" rows={data.byWeek.map(w => ({ ...w, key: w.weekStart, label: shortDay(`${w.weekStart}T12:00:00Z`) }))} />
            </div>
          </details>
        </>
      )}
    </Section>
  )
}
