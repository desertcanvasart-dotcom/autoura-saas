'use client'

import { useReportWords } from '@/components/reports/useReportWords'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AnalyticsSummary } from '@/lib/reports/analytics'

export default function BookedChart({ weeks, currency }: { weeks: AnalyticsSummary['weeks']; currency: string }) {
  const { t, language, money, short, shortDay: label } = useReportWords()
  if (!weeks.some(w => w.trips)) return <p className="text-sm text-gray-500">{t('Nothing was booked in this period.')}</p>
  return (
    <div className="h-52 lg:h-64" role="img" aria-label={`${t('Booked per week')}: ${weeks.filter(w => w.trips).map(w => `${label(w.weekStart)} ${money(w.amount, currency)}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={weeks.map(w => ({ ...w, week: label(w.weekStart) }))} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e5e7eb" />
          <XAxis dataKey="week" tick={{ fontSize: 12, fill: '#6b7280' }} tickLine={false} axisLine={{ stroke: '#d1d5db' }} minTickGap={12} />
          <YAxis width={language === 'en' ? 52 : 68} tick={{ fontSize: 12, fill: '#6b7280' }} tickLine={false} axisLine={false} tickCount={4} tickFormatter={n => short(n, currency)} />
          <Tooltip cursor={{ fill: '#f3f4f6' }} formatter={v => [money(Number(v), currency), t('Booked')]} labelFormatter={w => t('Week of {date}', { date: String(w) })} />
          <Bar dataKey="amount" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
