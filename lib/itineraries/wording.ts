// ============================================
// An itinerary's words in the customer's language (shared: page and PDF)
// ============================================
// The share page, the itinerary PDF and the trip map write English here and
// ask for each phrase in the customer's language. Without a wording every
// phrase comes back as it is, so English is unchanged. The wording itself is
// made on the server (lib/itineraries/language.ts), and only when every
// sentence the customer reads is approved: never half a document.

import type { CustomerLanguage } from '@/lib/customer-language/languages'
import { moneyIn } from '@/lib/customer-language/money'

export interface TripWording {
  language: CustomerLanguage
  locale: string
  /** Fixed phrases, by their English. */
  words: Record<string, string>
  /** The trip's own approved sentences, by their English. */
  texts: Record<string, string>
  /** The company's payment terms, which are written from its settings. */
  paymentTerms?: string
}

const fold = (s: string) => s.replace(/\s+/g, ' ').trim()
const ROAD = /^About (.+?) (each way )?by road from (.+)$/
const PARTY = /^(\d+) adults?(?:, (\d+) child(?:ren)?(?: \((.+)\))?)?$/

/** "3h30", "2h", "45 min" → 3時間30分, 2時間, 45分. */
const japaneseTime = (time: string) => time.replace(/(\d+)h(\d+)?/, (_, h, min) => `${h}時間${min ? `${Number(min)}分` : ''}`).replace(/(\d+) min/, '$1分')

/** The city a road line leaves from. */
export const roadPlace = (line: string | null | undefined) => line?.match(ROAD)?.[3] ?? null

export function sayer(w?: TripWording | null) {
  /** A fixed phrase, "{n}" filled in. */
  const phrase = (en: string, values: Record<string, string | number> = {}) =>
    (w?.words[en] ?? en).replace(/\{(\w+)\}/g, (all, k) => (k in values ? String(values[k]) : all))
  /** The trip's own text. */
  const say = (s: string) => (w ? w.texts[fold(s)] ?? w.words[fold(s)] ?? s : s)
  return {
    locale: w?.locale ?? 'en-GB',
    phrase,
    say,
    /** Text of several lines, each approved on its own. */
    lines: (s: string) => (w ? s.split('\n').map(say).join('\n') : s),
    title: (s: string | null, day: number) => {
      const own = withoutDayPrefix(s)
      return own ? say(own) : phrase('Day {n}', { n: day })
    },
    /** "About 3h30 by road from Luxor". */
    road: (s: string) => {
      const m = w && s.match(ROAD)
      return m ? phrase(m[2] ? 'About {time} each way by road from {place}' : 'About {time} by road from {place}', { time: w.language === 'ja' ? japaneseTime(m[1]) : m[1], place: say(m[3]) }) : s
    },
    /** "2 adults, 1 child (7)". */
    party: (s: string) => {
      const m = w && s.match(PARTY)
      if (!m) return s
      const some = (n: string, one: string, many: string) => phrase(n === '1' ? one : many, { n })
      return some(m[1], '{n} adult', '{n} adults')
        + (m[2] ? `${w?.language === 'ja' ? '、' : ', '}${some(m[2], '{n} child', '{n} children')}` : '')
        + (m[3] ? ` (${(w?.language === 'ja' ? m[3].replace(/\b(?<!under )\d+/g, '$&歳').replace(/, /g, '、') : m[3]).replace(/under 1/g, () => phrase('under 1'))})` : '')
    },
    money: moneyIn(w?.language ?? 'en'),
  }
}

/** A day's title without a "Day 3:" of its own. */
export const withoutDayPrefix = (title: string | null | undefined) =>
  (title ?? '').replace(/^Day\s*\d+\s*[:\-–—]\s*/i, '').replace(/^Day\s*\d+$/i, '').trim()

/** Clean up service names for display. */
export function cleanServiceName(name: string, type: string): string {
  const cleaned = (name || '').replace(/^(Daily |Per Day |Standard )/i, '').replace(/\s+/g, ' ').trim()
  return cleaned || type || 'Service'
}
