// ============================================
// Checking what the AI copied: the parts cruises and hotels share
// ============================================
// A figure, date or currency that does not pass is emptied and shown as
// missing, never passed on.

import { SUPPORTED_CURRENCIES } from '@/lib/currency'
import { isRealIsoDate } from '@/lib/rates/calendar-date'
import { sheetAmount, type SheetPeriod, type SheetPrice } from '@/lib/rates/sheet-reader/cruise-sheet'

export const str = { type: 'string' } as const
export const list = (items: object) => ({ type: 'array', items }) as const
export const obj = (properties: Record<string, object>) =>
  ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false }) as const
export const oneOf = (...values: string[]) => ({ type: 'string', enum: values }) as const

export const currencyForm = oneOf('', ...SUPPORTED_CURRENCIES)

export const text = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
export const rows = (v: unknown, max: number): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object').slice(0, max) : []
export const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback)
export const lengths = (v: unknown) =>
  [...new Set((Array.isArray(v) ? v : []).map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 60))].sort((a, b) => a - b)

/** Every figure in a message. "2.900" may be 2.9 or two thousand nine hundred,
 *  so both count as printed; Arabic digits are read as Latin ones. */
export function figuresIn(message: string): Set<number> {
  const out = new Set<number>()
  const latin = message.replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x660)).replace(/\u066c/g, ',').replace(/\u066b/g, '.')
  for (const n of latin.match(/\d+(?:[.,]\d+)*/g) ?? []) {
    if (/^\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?$/.test(n)) {
      const cents = /[.,](\d{1,2})$/.exec(n)
      out.add(Number((cents ? n.slice(0, -cents[0].length) : n).replace(/[.,]/g, '') + (cents ? `.${cents[1]}` : '')))
    }
    out.add(Number(n.replace(',', '.')))
  }
  return out
}

export const MAX_PERIODS_READ = 60
export const MAX_LINES_READ = 200

export interface Checking {
  unclear: string[]
  /** A printed amount, digits only; '' (and a line to check) when it is not one. */
  amount: (v: unknown, what: string) => string
}

/** `pastedText`: the message the reply was read from, when it was pasted;
 *  every figure must then appear in it. */
export function startChecking(r: Record<string, unknown>, pastedText?: string): Checking {
  const unclear = (Array.isArray(r.unclear) ? r.unclear : []).map(v => text(v)).filter(Boolean).slice(0, 40)
  const printed = pastedText === undefined ? null : figuresIn(pastedText)
  return {
    unclear,
    amount: (v, what) => {
      const s = text(v, 20).replace(/,(?=\d{3}(\D|$))/g, '').replace(/^[^\d]+|[^\d]+$/g, '')
      if (!text(v, 20)) return ''
      const n = sheetAmount(s)
      if (n === null) { unclear.push(`${what}: "${text(v, 20)}" is not a price. Please enter it.`); return '' }
      if (printed && !printed.has(n)) { unclear.push(`${what}: ${s} is not in the message. Please enter it.`); return '' }
      return s
    },
  }
}

const currencyOf = (v: unknown) => pick(text(v, 3).toUpperCase(), ['', ...SUPPORTED_CURRENCIES], '')

/** The periods, with the raw entry of each for what only one form has. */
export function checkPeriods(v: unknown, c: Checking): Array<{ period: SheetPeriod; raw: Record<string, unknown> }> {
  const out: Array<{ period: SheetPeriod; raw: Record<string, unknown> }> = []
  for (const p of rows(v, MAX_PERIODS_READ)) {
    const id = text(p.id, 40)
    if (!id || out.some(o => o.period.id === id)) continue
    const label = text(p.label, 80)
    const ranges = rows(p.ranges, 40).map(x => ({
      from: isRealIsoDate(text(x.from, 10)) ? text(x.from, 10) : '',
      to: isRealIsoDate(text(x.to, 10)) ? text(x.to, 10) : '',
    }))
    out.push({ raw: p, period: {
      id, label, ranges: ranges.length ? ranges : [{ from: '', to: '' }],
      guide: c.amount(p.guide, `${label || id}, guide`), guide_currency: currencyOf(p.guide_currency), source: text(p.source),
    } })
  }
  return out
}

/** One line's prices: one per known period. */
export function checkPrices(v: unknown, periods: SheetPeriod[], name: string, c: Checking): SheetPrice[] {
  const out: SheetPrice[] = []
  for (const p of rows(v, MAX_PERIODS_READ)) {
    const period = periods.find(x => x.id === text(p.period, 40))
    if (!period || out.some(o => o.period === period.id)) continue
    const at = [name, period.label].filter(Boolean).join(', ')
    out.push({
      period: period.id,
      double: c.amount(p.double, `${at}, double`),
      single: c.amount(p.single, `${at}, single`),
      single_is: pick(p.single_is, ['price', 'supplement', 'percent', 'none'] as const, 'price'),
      triple: c.amount(p.triple, `${at}, triple`),
      triple_is: pick(p.triple_is, ['price', 'reduction', 'percent'] as const, 'price'),
      source: text(p.source),
    })
  }
  return out
}

export const checkBasis = (l: Record<string, unknown>) => ({
  passport: pick(l.passport, ['', 'all', 'eu', 'non_eu'] as const, ''),
  basis_source: text(l.basis_source),
})

/** What is said once for the whole sheet. Last: checking adds to `unclear`. */
export const checkWhole = (r: Record<string, unknown>, c: Checking) => ({
  supplier: text(r.supplier, 160),
  currency: currencyOf(r.currency),
  currency_source: text(r.currency_source),
  passport_source: text(r.passport_source),
  notes: (Array.isArray(r.notes) ? r.notes : []).map(v => text(v, 500)).filter(Boolean).slice(0, 60),
  unclear: c.unclear.slice(0, 60),
})

/** True when the reply held more than the app keeps: never shown as whole. */
export function sheetTooLong(reply: unknown): boolean {
  const r = (reply ?? {}) as { periods?: unknown[]; lines?: unknown[] }
  return (r.periods?.length ?? 0) > MAX_PERIODS_READ || (r.lines?.length ?? 0) > MAX_LINES_READ
}
