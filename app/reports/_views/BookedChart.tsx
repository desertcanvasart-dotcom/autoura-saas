'use client'

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMoney } from '@/lib/currency-totals'
import type { AnalyticsSummary } from '@/lib/reports/analytics'

const label = (weekStart: string) => new Date(`${weekStart}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export default function BookedChart({ weeks, currency }: { weeks: AnalyticsSummary['weeks']; currency: string }) {
  if (!weeks.some(w => w.trips)) return <p className="text-sm text-gray-500">Nothing was booked in this period.</p>
  const short = (n: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(n)
  return (
    <div className="h-52 lg:h-64" role="img" aria-label={`Booked per week: ${weeks.filter(w => w.trips).map(w => `${label(w.weekStart)} ${formatMoney(w.amount, currency)}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={weeks.map(w => ({ ...w, week: label(w.weekStart) }))} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e5e7eb" />
          <XAxis dataKey="week" tick={{ fontSize: 12, fill: '#6b7280' }} tickLine={false} axisLine={{ stroke: '#d1d5db' }} minTickGap={12} />
          <YAxis width={52} tick={{ fontSize: 12, fill: '#6b7280' }} tickLine={false} axisLine={false} tickCount={4} tickFormatter={short} />
          <Tooltip cursor={{ fill: '#f3f4f6' }} formatter={v => [formatMoney(Number(v), currency), 'Booked']} labelFormatter={w => `Week of ${w}`} />
          <Bar dataKey="amount" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
