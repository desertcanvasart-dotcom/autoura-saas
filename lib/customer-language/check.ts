// ============================================
// A translation states the facts of its English, no more, no less
// ============================================
// The website translator's rule (lib/publish/engine/translate.ts), for every
// language a customer can read: the same numbers and the same currencies,
// exactly; the same months and weekdays. The month and weekday
// names come from the language's own calendar (Intl), so no word list is kept
// by hand. Japanese writes a month with its number ("1月"): that number is
// the month, not a fact added.

import { LANGUAGE_INFO, type CustomerLanguage } from './languages'

// A number with its separators: "1,250", "1.250" and "1 250" (French) are
// one number, compared by its digits.
const DIGIT = /\p{Nd}+(?:(?:[.,:'’\/-]|[ \u00a0\u202f](?=\p{Nd}{3}(?!\p{Nd})))\p{Nd}+)*/gu
const CURRENCY = /\p{Sc}|(?<![\p{L}])(?:EUR|USD|GBP|EGP|CHF|JPY|CAD|AUD|SAR|AED|LE)(?![\p{L}])/gu
// Japanese months and days of the month: "1月", "15日".
const JA_MONTH = /\p{Nd}{1,2}\s*月(?!曜)/gu
const JA_DAY = /(\p{Nd}{1,2})\s*日/gu

interface Calendar { months: Map<string, number>; weekdays: Map<string, number> }

/** Forms a sentence uses that Intl does not give: Russian "в январе", "в среду", "до пятницы". */
const EXTRA_FORMS: Partial<Record<CustomerLanguage, { months: Array<[string, number]>; weekdays: Array<[string, number]> }>> = {
  ru: {
    months: ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре']
      .map((w, i): [string, number] => [w, i]),
    // Sunday is 0, as calendarNames' weeks start on a Sunday.
    weekdays: [['воскресенья', 0], ['понедельника', 1], ['вторника', 2], ['среду', 3], ['среды', 3], ['четверга', 4],
      ['пятницу', 5], ['пятницы', 5], ['субботу', 6], ['субботы', 6]],
  },
}
const cache = new Map<CustomerLanguage, Calendar>()

/** The language's month and weekday names (long and short, lower case), each to its number. */
export function calendarNames(language: CustomerLanguage): Calendar {
  const hit = cache.get(language)
  if (hit) return hit
  const locale = LANGUAGE_INFO[language].locale
  const named = (opts: Intl.DateTimeFormatOptions, dates: Date[], out: Map<string, number>, min: number) => {
    const f = new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' })
    dates.forEach((d, i) => {
      const n = f.format(d).toLowerCase().replace(/\.$/, '')
      if (n.length >= min && !out.has(n)) out.set(n, i)
    })
  }
  const months = Array.from({ length: 12 }, (_, m) => new Date(Date.UTC(2026, m, 15)))
  const week = Array.from({ length: 7 }, (_, d) => new Date(Date.UTC(2026, 0, 4 + d)))
  const out: Calendar = { months: new Map(), weekdays: new Map() }
  // Full names only: short ones are words too ("Sun", "Sat", Spanish "mar" =
  // sea). English also reads "Jan", "Feb"…, which are not. Japanese month
  // names are numbers ("1月"): read by JA_MONTH instead.
  if (language !== 'ja') named({ month: 'long' }, months, out.months, 3)
  if (language === 'en') named({ month: 'short' }, months, out.months, 3)
  // A month as a date writes it: Russian "15 января", not "январь".
  if (language !== 'ja') {
    const f = new Intl.DateTimeFormat(LANGUAGE_INFO[language].locale, { day: 'numeric', month: 'long', timeZone: 'UTC' })
    months.forEach((d, i) => {
      const word = (f.format(d).toLowerCase().match(/\p{L}+/gu) ?? []).sort((a, b) => b.length - a.length)[0]
      if (word && word.length >= 3 && !out.months.has(word)) out.months.set(word, i)
    })
  }
  named({ weekday: 'long' }, week, out.weekdays, 2)
  for (const [word, n] of EXTRA_FORMS[language]?.months ?? []) if (!out.months.has(word)) out.months.set(word, n)
  for (const [word, n] of EXTRA_FORMS[language]?.weekdays ?? []) if (!out.weekdays.has(word)) out.weekdays.set(word, n)
  cache.set(language, out)
  return out
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The months or weekdays the text names, as numbers, sorted. */
function namesIn(text: string, names: Map<string, number>, language: CustomerLanguage): number[] {
  if (!names.size) return []
  // English writes them with a capital: "may" is not May, "march" not March.
  const keys = [...names.keys()].map(k => (language === 'en' ? k.charAt(0).toUpperCase() + k.slice(1) : k))
  const alts = keys.sort((a, b) => b.length - a.length).map(escape).join('|')
  // Japanese has no spaces between words: no word edges there.
  const re = language === 'ja'
    ? new RegExp(`(?:${alts})`, 'gu')
    : new RegExp(`(?<![\\p{L}\\p{M}])(?:${alts})(?![\\p{L}\\p{M}])`, language === 'en' ? 'gu' : 'giu')
  return [...text.matchAll(re)].map(m => names.get(m[0].toLowerCase()) ?? -1)
}

const sorted = (re: RegExp, text: string) => [...text.matchAll(re)].map(m => m[0].replace(/[^\p{Nd}\p{Sc}\p{L}]/gu, '')).sort()
const same = <T,>(a: T[], b: T[]) => a.length === b.length && [...a].sort().every((x, i) => x === [...b].sort()[i])

export interface CheckProblem { rule: 'numbers' | 'currency' | 'dates'; text: string }

/** What the translation changes of its English's facts; [] when it keeps them all. */
export function checkCustomerTranslation(source: string, text: string, language: CustomerLanguage): CheckProblem[] {
  const problems: CheckProblem[] = []
  const en = calendarNames('en'), to = calendarNames(language)
  let target = text
  const targetMonths: number[] = []
  if (language === 'ja') {
    for (const m of target.matchAll(JA_MONTH)) targetMonths.push(Number(m[0].replace(/\D/g, '')) - 1)
    target = target.replace(JA_MONTH, ' ').replace(JA_DAY, '$1 ')
  }
  if (!same(sorted(DIGIT, source), sorted(DIGIT, target))) problems.push({ rule: 'numbers', text: 'its numbers differ' })
  if (!same(sorted(CURRENCY, source), sorted(CURRENCY, target))) problems.push({ rule: 'currency', text: 'its currency or price differs' })
  const months = same(namesIn(source, en.months, 'en'), [...targetMonths, ...namesIn(text, to.months, language)])
  const weekdays = same(namesIn(source, en.weekdays, 'en'), namesIn(text, to.weekdays, language))
  if (!months || !weekdays) problems.push({ rule: 'dates', text: 'its months or weekdays differ' })
  return problems
}
