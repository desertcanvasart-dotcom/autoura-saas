// ============================================
// New dated prices beside the saved ones
// ============================================
// A sheet for next winter must not delete this winter, and a price given for
// three nights in January must not replace the season around it. So a rate's
// saved periods and the accepted new ones are merged here, for the screen's
// preview and again on the server when saving.
//
// The engine prices a date from the SHORTEST period covering it
// (seasonForTravelDate). Therefore, for an accepted price:
//   - same dates as a saved period  → that period's figures are updated; a
//     figure the sheet does not give (a guide's bed, the other passport) stays
//   - inside a longer saved period  → added; the longer one stays whole
//   - partly over a saved period, or around a shorter one → the saved period
//     keeps only the dates the new price does not cover
// Dates the sheet does not mention keep their saved price.

import type { RateSeason } from '@/lib/rates/rate-seasons'

export interface AcceptedPeriod {
  from: string
  to: string
  name: string
  rates: Record<string, number>
}

export type PeriodStatus = 'new' | 'same' | 'changed' | 'overlap'

export interface PeriodComparison {
  status: PeriodStatus
  /** The saved period with the same dates. */
  exact: RateSeason | null
  /** Saved periods whose price on some of these dates would change. */
  overlaps: RateSeason[]
}

type Dates = { from: string; to: string }
export const periodKey = (p: Dates) => `${p.from}|${p.to}`
const meets = (a: Dates, b: Dates) => a.from <= b.to && b.from <= a.to
const contains = (outer: Dates, inner: Dates) => outer.from <= inner.from && outer.to >= inner.to
const span = (p: Dates) => Date.parse(`${p.to}T00:00:00Z`) - Date.parse(`${p.from}T00:00:00Z`)
export const shift = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** What a saved period charges: an empty non-EU figure means the EU one. */
export const savedFigure = (saved: Record<string, number>, field: string): number =>
  Number(saved[field]) || (field.endsWith('_non_eur') ? Number(saved[field.replace('_non_eur', '_eur')]) || 0 : 0)

const differs = (saved: Record<string, number>, offered: Record<string, number>) =>
  Object.entries(offered).some(([k, v]) => Math.abs(savedFigure(saved, k) - v) > 0.004)

/** One offered price against the saved periods. `offered`: the dates of every
 *  price the sheet gives this rate; those are compared on their own line. */
export function comparePeriod(saved: RateSeason[], offer: AcceptedPeriod, offered: ReadonlySet<string>): PeriodComparison {
  const exact = saved.find(s => periodKey(s) === periodKey(offer)) ?? null
  const overlaps = saved.filter(s => !offered.has(periodKey(s)) && meets(s, offer) &&
    // Already saved with these dates: a longer period around it never sets the
    // price here, so only one that beats it is worth asking about.
    (!exact || span(s) <= span(offer)))
  if (overlaps.length > 0) return { status: 'overlap', exact, overlaps }
  if (!exact) return { status: 'new', exact, overlaps }
  return { status: differs(exact.rates, offer.rates) ? 'changed' : 'same', exact, overlaps }
}

/** The dates of `s` that `cut` does not cover: none, one or two pieces. */
function outside<T extends Dates>(s: T, cut: Dates): T[] {
  if (!meets(s, cut)) return [s]
  const out: T[] = []
  if (s.from < cut.from) out.push({ ...s, to: shift(cut.from, -1) })
  if (s.to > cut.to) out.push({ ...s, from: shift(cut.to, 1) })
  return out
}

/** The rate's periods after saving the accepted prices. */
export function mergePeriods(saved: RateSeason[], accepted: AcceptedPeriod[], offered: ReadonlySet<string>): RateSeason[] {
  const acceptedByKey = new Map(accepted.map(a => [periodKey(a), a]))
  const out: RateSeason[] = []
  const updated = new Set<string>()

  for (const s of saved) {
    const key = periodKey(s)
    const same = acceptedByKey.get(key)
    if (same) {
      out.push({ ...s, rates: { ...s.rates, ...same.rates } })
      updated.add(key)
      continue
    }
    // On the sheet but not accepted: kept exactly as saved.
    if (offered.has(key)) { out.push(s); continue }
    let pieces = [s]
    // Until nothing more is cut: one price may trim a period down to where
    // another, until then safely inside it, is the longer of the two.
    for (let before = ''; before !== pieces.map(periodKey).join(); ) {
      before = pieces.map(periodKey).join()
      for (const a of accepted) {
        pieces = pieces.flatMap(p => (contains(p, a) && span(p) > span(a) ? [p] : outside(p, a)))
      }
    }
    out.push(...pieces)
  }
  for (const a of accepted) {
    if (!updated.has(periodKey(a))) out.push({ name: a.name, from: a.from, to: a.to, rates: { ...a.rates } })
  }
  return out.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))
}
