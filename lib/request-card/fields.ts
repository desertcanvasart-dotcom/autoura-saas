// ============================================
// The request card: what it can hold (migration 560)
// ============================================
// Pure: the reader, the API and the card on screen share it. Every value goes
// through cleanValue, whoever wrote it, so the same answer is always the same
// value (that is how a repeated suggestion is recognised).

import { msg } from '@/lib/i18n/core'

export type CardField =
  | 'start_date' | 'end_date' | 'dates_note' | 'days' | 'adults' | 'children' | 'child_ages'
  | 'cities' | 'interests' | 'budget' | 'language' | 'nationality'
export type CardValue = string | number | string[] | number[]

type Kind = 'date' | 'text' | 'number' | 'list' | 'ages'

export const CARD_FIELDS: ReadonlyArray<{ key: CardField; label: string; kind: Kind; hint?: string; ask: string }> = [
  { key: 'start_date', label: msg('First day'), kind: 'date', ask: 'The first day of the trip, YYYY-MM-DD. Only when the day is stated; assume the next such date.' },
  { key: 'end_date', label: msg('Last day'), kind: 'date', ask: 'The last day of the trip, YYYY-MM-DD. Only when the day is stated.' },
  { key: 'dates_note', label: msg('About the dates'), kind: 'text', hint: msg('Mid March, flexible'), ask: 'What they say about the dates that is not an exact day: "mid March", "flexible by a week".' },
  { key: 'days', label: msg('Days'), kind: 'number', ask: 'How many days the trip lasts, a whole number. 7 nights is 8 days. Not when both dates are given.' },
  { key: 'adults', label: msg('Adults'), kind: 'number', ask: 'How many adults travel, the writer included, a whole number.' },
  { key: 'children', label: msg('Children'), kind: 'number', ask: 'How many children travel, a whole number. 0 only when they say there are none.' },
  { key: 'child_ages', label: msg('Ages of the children'), kind: 'ages', hint: msg('4, 9'), ask: 'The ages of the children, whole numbers separated by commas.' },
  { key: 'cities', label: msg('Cities'), kind: 'list', hint: msg('Cairo, Luxor'), ask: 'The cities, towns or regions of the trip, in their order, in English, separated by commas: Cairo, Luxor, Siwa. For a transfer, where it starts and where it ends. Never a temple, museum, hotel or airport: those are interests, or the city they are in when that is certain.' },
  { key: 'interests', label: msg('Interests'), kind: 'list', hint: msg('Nile cruise, diving'), ask: 'What they want to see or do, sights by name, short, in English, separated by commas.' },
  { key: 'budget', label: msg('Budget'), kind: 'text', hint: msg('3000 USD in total'), ask: 'What they say they can or want to spend: amount, currency code, then "per person" or "in total" when they say which. Example: 3000 USD in total. Never a price the company gave, not even when they agree to it. Never estimate it.' },
  { key: 'language', label: msg('Language'), kind: 'text', hint: msg('Spanish'), ask: 'The language the customer writes in, its English name: Spanish.' },
  { key: 'nationality', label: msg('Nationality'), kind: 'text', hint: msg('Mexican'), ask: 'The nationality or passport they STATE, in English: Mexican. Never guess it from the language, the name, the phone number or where they live.' },
]

const FIELD = new Map(CARD_FIELDS.map(f => [f.key as string, f]))
export const isCardField = (k: unknown): k is CardField => typeof k === 'string' && FIELD.has(k)

export interface CardEntry { value: CardValue; quote?: string | null; at?: string; by?: string | null }
export type CardEntries = Partial<Record<CardField, CardEntry>>

const MAX_LIST = 20
const text = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const realDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v

const whole = (v: unknown) => {
  const s = text(v, 10)
  return /^\d{1,3}$/.test(s) ? Number(s) : null
}

/** The value as it is kept; null when it is empty or not one. */
export function cleanValue(field: CardField, raw: unknown): CardValue | null {
  switch (FIELD.get(field)!.kind) {
    case 'date': { const d = text(raw, 10); return realDate(d) ? d : null }
    case 'number': {
      const n = whole(raw)
      return n === null || (n === 0 && field !== 'children') ? null : n
    }
    case 'ages': {
      const ages = (Array.isArray(raw) ? raw : text(raw, 100).split(/[,、，]/)).map(whole)
      return ages.length && ages.length <= MAX_LIST && ages.every((a): a is number => a !== null && a <= 17) ? [...ages].sort((a, b) => a - b) : null
    }
    case 'list': {
      const seen = new Map<string, string>()
      for (const p of Array.isArray(raw) ? raw : String(raw ?? '').split(/[,、，;\n]/)) {
        const t = text(p, 60)
        if (t && !seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t)
      }
      return seen.size ? [...seen.values()].slice(0, MAX_LIST) : null
    }
    default: return text(raw, field === 'dates_note' ? 120 : 60) || null
  }
}

/** The value as the edit box holds it. */
export const valueText = (v: CardValue): string => (Array.isArray(v) ? v.join(', ') : String(v))

/** The value as a person reads it. */
export function showValue(field: CardField, v: CardValue): string {
  if (FIELD.get(field)!.kind !== 'date') return valueText(v)
  const d = new Date(`${v}T00:00:00Z`)
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}
