'use client'

// How fast new leads are answered (docs/plans/SALES-BOARD.md, stage A).

import { useReportWords } from '@/components/reports/useReportWords'
import { msg } from '@/lib/i18n/core'
import type { ReplyFigures, ReplySummary } from '@/lib/reports/reply-times'
import { Section } from './parts'
import type { Report } from './useReport'

const SOURCE: Record<string, string> = { website: msg('Website'), email: msg('Email'), whatsapp: 'WhatsApp', concierge: msg('AI Concierge') }
export const sourceLabel = (s: string) => SOURCE[s] ?? s
const th = '!px-1.5 sm:!px-3 py-2 text-right text-xs font-medium text-gray-500'
const td = '!px-1.5 sm:!px-3 py-2 text-right text-gray-900 whitespace-nowrap'

function Figures({ head, rows }: { head: string; rows: Array<ReplyFigures & { key: string; label: string }> }) {
  const { t, wait, pct } = useReportWords()
  return (
    <div className="overflow-x-auto"><table className="w-full text-sm">
      <thead>
        <tr className="border-b border-gray-200">
          <th className={`${th} !text-left`}>{head}</th><th className={th}>{t('Leads')}</th><th className={th}>{t('Not answered')}</th><th className={th}>{t('Typical reply')}</th><th className={th}>{t('In 2 hours')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.key} className="border-b border-gray-100 last:border-0 tabular-nums">
            <td className={`${td} !text-left`}>{r.label}</td>
            <td className={td}>{r.leads}</td>
            <td className={`${td} ${r.unanswered ? 'font-medium text-red-700' : ''}`}>{r.unanswered}</td>
            <td className={td}>{wait(r.medianMinutes)}</td>
            <td className={td}>{r.fastPercent == null ? '—' : pct(r.fastPercent)}</td>
          </tr>
        ))}
      </tbody>
    </table></div>
  )
}

export default function ReplyTimes({ report }: { report: Report<ReplySummary> }) {
  const { t, shortDay } = useReportWords()
  return (
    <Section id="reply-times" title={t('Reply speed')} report={report}
      note={t('From a new lead’s first message to our first reply in Autoura, nights included. People we wrote to first are not counted.')}>
      {data => data.total.leads === 0 ? <p className="text-sm text-gray-500">{t('No new leads in this period.')}</p> : (
        <>
          <Figures head={t('Source')} rows={data.bySource.map(s => ({ ...s, key: s.source, label: t(sourceLabel(s.source)) }))} />
          <details className="mt-2">
            <summary className="text-sm text-primary-700 cursor-pointer hover:underline">{t('Week by week')}</summary>
            <div className="max-h-72 overflow-y-auto mt-1">
              <Figures head={t('Week of')} rows={data.byWeek.map(w => ({ ...w, key: w.weekStart, label: shortDay(`${w.weekStart}T12:00:00Z`) }))} />
            </div>
          </details>
        </>
      )}
    </Section>
  )
}
