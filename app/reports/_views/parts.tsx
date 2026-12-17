import type { ReactNode } from 'react'
import type { Report } from './useReport'

// The pieces every section of the Analytics page is made of.

export const percent = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '—')
export const shortDay = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
export const longDay = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

/** A white card that says when its report is loading or could not be read. */
export function Section<T>({ id, title, note, action, report, children }: {
  id: string; title: string; note?: ReactNode; action?: ReactNode; report: Report<T>; children: (data: T) => ReactNode
}) {
  if (report.state === 'off') return null
  return (
    <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 min-w-0" aria-labelledby={id}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="text-base font-semibold text-gray-900">{title}</h2>
        {action}
      </div>
      {note && <p className="text-xs text-gray-500 mt-1">{note}</p>}
      <div className="mt-3">
        {report.state === 'failed' ? <p className="text-sm text-red-700">This could not be loaded. <button type="button" onClick={report.retry} className="font-medium underline">Retry</button></p> : report.data ? children(report.data) : <p className="text-sm text-gray-500" role="status">Loading…</p>}
      </div>
    </section>
  )
}

/** A name, a bar and its figure. */
export function BarRow({ label, value, of, figure }: { label: string; value: number; of: number; figure: ReactNode }) {
  return (
    <li className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto] sm:grid-cols-[8rem_minmax(0,1fr)_auto] items-center gap-3 py-1.5 text-sm">
      <span className="text-gray-900 truncate" title={label}>{label}</span>
      <span className="block h-3.5" aria-hidden>
        <span className="block h-full rounded-r bg-primary-600" style={{ width: `${of ? (value / of) * 100 : 0}%`, minWidth: value ? 3 : 0 }} />
      </span>
      <span className="text-right tabular-nums text-gray-900 min-w-[5rem]">{figure}</span>
    </li>
  )
}
