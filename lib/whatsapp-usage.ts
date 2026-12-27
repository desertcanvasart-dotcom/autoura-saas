// A company's WhatsApp messages by month, as the Settings card shows them.
// Pure. Rows come from whatsapp_usage_by_month (migration 557).

export interface UsageRow { month: string; kind: string | null; category: string | null; sent: number; charged: number; failed: number }
export interface UsageMonth { month: string; replies: number; utility: number; marketing: number; other: number; total: number; charged: number; failed: number }

/** Newest month first. Messages from before categories were kept count as "other". */
export function usageMonths(rows: readonly UsageRow[]): UsageMonth[] {
  const by = new Map<string, UsageMonth>()
  for (const r of rows) {
    const m = by.get(r.month) ?? { month: r.month, replies: 0, utility: 0, marketing: 0, other: 0, total: 0, charged: 0, failed: 0 }
    const category = r.category?.toLowerCase()
    const column = category === 'utility' || category === 'marketing' ? category : r.kind === 'reply' ? 'replies' : 'other'
    m[column] += Number(r.sent)
    m.total += Number(r.sent)
    m.charged += Number(r.charged)
    m.failed += Number(r.failed)
    by.set(r.month, m)
  }
  return [...by.values()].sort((a, b) => b.month.localeCompare(a.month))
}
