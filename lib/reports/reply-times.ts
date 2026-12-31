// ============================================
// How fast new leads are answered
// ============================================
// Rows come from lead_reply_times() (migration 506): one per lead, when they
// asked and when we first answered. Times are elapsed time, nights included.

export const FAST_REPLY_MINUTES = 120

export interface ReplyRow {
  client_id: string
  client_name: string | null
  source: string
  asked_at: string
  replied_at: string | null
}

export interface ReplyFigures {
  leads: number
  answered: number
  unanswered: number
  /** The middle first-reply time of the leads that were answered. */
  medianMinutes: number | null
  /** Answered within two hours, of the leads who have had two hours. */
  fastPercent: number | null
}

export interface ReplySummary {
  total: ReplyFigures
  bySource: Array<ReplyFigures & { source: string }>
  /** Monday-to-Sunday weeks (UTC), newest first; weeks with no lead included. */
  byWeek: Array<ReplyFigures & { weekStart: string }>
  /** Newest first. */
  waiting: Array<{ clientId: string; name: string; source: string; askedAt: string }>
}

const minutesBetween = (a: string, b: string | number) => (new Date(b).getTime() - new Date(a).getTime()) / 60000

export function figuresOf(rows: readonly ReplyRow[], now: Date): ReplyFigures {
  const waits = rows.filter(r => r.replied_at).map(r => minutesBetween(r.asked_at, r.replied_at!)).sort((a, b) => a - b)
  const mid = Math.floor(waits.length / 2)
  // Someone who asked ten minutes ago has not been answered late.
  const due = rows.filter(r => r.replied_at || minutesBetween(r.asked_at, now.getTime()) >= FAST_REPLY_MINUTES)
  const fast = waits.filter(m => m <= FAST_REPLY_MINUTES).length
  return {
    leads: rows.length,
    answered: waits.length,
    unanswered: rows.length - waits.length,
    medianMinutes: waits.length === 0 ? null : waits.length % 2 ? waits[mid] : (waits[mid - 1] + waits[mid]) / 2,
    fastPercent: due.length === 0 ? null : Math.round((fast / due.length) * 100),
  }
}

/** Monday of the date's week, UTC, as YYYY-MM-DD. */
export function weekStartOf(at: Date): string {
  const d = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()))
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

export function summariseReplies(rows: readonly ReplyRow[], from: Date, now: Date): ReplySummary {
  const group = (key: (r: ReplyRow) => string) => {
    const map = new Map<string, ReplyRow[]>()
    for (const r of rows) map.set(key(r), [...(map.get(key(r)) ?? []), r])
    return map
  }
  const weeks = group(r => weekStartOf(new Date(r.asked_at)))
  const byWeek: ReplySummary['byWeek'] = []
  for (let w = new Date(`${weekStartOf(now)}T00:00:00Z`); w.toISOString().slice(0, 10) >= weekStartOf(from); w = new Date(w.getTime() - 7 * 864e5)) {
    const weekStart = w.toISOString().slice(0, 10)
    byWeek.push({ weekStart, ...figuresOf(weeks.get(weekStart) ?? [], now) })
  }
  return {
    total: figuresOf(rows, now),
    bySource: [...group(r => r.source)].map(([source, list]) => ({ source, ...figuresOf(list, now) })).sort((a, b) => b.leads - a.leads),
    byWeek,
    waiting: rows.filter(r => !r.replied_at)
      .sort((a, b) => new Date(b.asked_at).getTime() - new Date(a.asked_at).getTime())
      .map(r => ({ clientId: r.client_id, name: r.client_name || 'No name', source: r.source, askedAt: r.asked_at })),
  }
}

/** "40 min", "3.5 h", "2 days". */
export function waitOf(minutes: number): { n: number; unit: 'min' | 'h' | 'days' } {
  if (minutes < 60) return { n: Math.max(1, Math.round(minutes)), unit: 'min' }
  const round = (n: number) => Math.round(n * 10) / 10
  return minutes < 48 * 60 ? { n: round(minutes / 60), unit: 'h' } : { n: round(minutes / 1440), unit: 'days' }
}
export function formatWait(minutes: number | null): string {
  if (minutes == null) return '—'
  const { n, unit } = waitOf(minutes)
  return `${n} ${unit}`
}
