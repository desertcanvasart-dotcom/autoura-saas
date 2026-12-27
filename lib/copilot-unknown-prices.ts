// ============================================
// Amounts in an AI reply that nobody gave it
// ============================================
// Owner, 2026-12-27 (docs/plans/CONVERSATIONAL-CRM.md, phase 5, M10). The
// prompt tells the AI to quote only the rates it was handed. This checks what
// it wrote: every amount of money must be one of those rates (or the same
// rate for the party, or the stated percentage of one), an amount in the
// company's own instructions or reviewed knowledge, or the price of a quote
// this customer has. Anything else is shown to the person before it is sent.
// It warns and never blocks. Pure.

export interface Money { amount: number; currency: string | null; text: string }

// The euro sign here is read, never shown: it is what a customer or the AI
// typed, and it means euros whatever the company bills in.
const CURRENCY: Array<[RegExp, string]> = [
  [/^(€|EUR|euros?)$/i, 'EUR'], [/^(US\$|\$|USD|dollars?|dólares|ドル)$/i, 'USD'], [/^(£|GBP)$/i, 'GBP'],
  [/^(¥|JPY|yen|円)$/i, 'JPY'], [/^(EGP|L\.?E\.?)$/i, 'EGP'],
]
const currencyOf = (raw: string) => CURRENCY.find(([re]) => re.test(raw))?.[1] ?? (/^[A-Z]{3}$/.test(raw) ? raw : null)

const NUM = String.raw`\d{1,3}(?:[.,\u00a0\u202f ]\d{3})+(?:[.,]\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2})?(?!\d)`
const RANGE = String.raw`(?:\s?[-–—]\s?(${NUM}))?`
const CODES = 'EUR|USD|GBP|JPY|EGP|CHF|CAD|AUD|AED|SAR'
// "LE" in capitals only: "le 5 mars" is a date.
const BEFORE = String.raw`US\$|[€$£¥]|\b(?:${CODES}|LE|L\.E\.?)`
const AFTER = String.raw`[€$£¥]|円|ドル|(?:${CODES}|LE|L\.E\.?|[Ee]uros?|[Dd]ollars?|[Dd]ólares|[Yy]en)(?![A-Za-zÀ-ÿ])`
const MONEY = new RegExp(String.raw`(${BEFORE})\s?(${NUM})${RANGE}|(?<![\d.,])(${NUM})${RANGE}\s?(${AFTER})`, 'g')

/** "1.200,50", "1,200.50", "1 200" → 1200.5, 1200.5, 1200. */
export function readAmount(raw: string): number {
  const s = raw.replace(/[\s\u00a0\u202f]/g, '')
  const cents = /[.,](\d{1,2})$/.exec(s)
  const whole = (cents ? s.slice(0, -cents[0].length) : s).replace(/[.,]/g, '')
  return Number(cents ? `${whole}.${cents[1]}` : whole)
}

/** Every amount with a currency beside it. */
export function moneyIn(text: string): Money[] {
  return [...text.matchAll(MONEY)].flatMap(m => {
    const currency = currencyOf(m[1] ?? m[6])
    return [m[2] ?? m[4], m[3] ?? m[5]].filter(Boolean).map(n => ({ amount: readAmount(n), currency, text: m[0].trim() }))
  })
}

/** The rates of a RATES block (lib/copilot-rates), each per person and for the whole party it is for. */
export function ratesIn(block: string): Money[] {
  let currency: string | null = null
  const out: Money[] = []
  const add = (price: string, from: number, to: number) => {
    const amount = Number(price)
    out.push({ amount, currency, text: price })
    for (let n = from; n <= to; n++) out.push({ amount: amount * n, currency, text: price })
  }
  for (const line of block.split('\n')) {
    if (/^Tour:/.test(line)) currency = null
    currency = /per person, ([A-Z]{3})/.exec(line)?.[1] ?? currency
    for (const m of line.matchAll(/(\d+)(?:–(\d+))? pax (\d+(?:\.\d+)?)/g)) add(m[3], Number(m[1]), Number(m[2] ?? m[1]))
    const dated = /, (\d+) pax\): (\d+(?:\.\d+)?)/.exec(line)
    if (dated) add(dated[2], Number(dated[1]), Number(dated[1]))
  }
  return out
}

/** The amounts in `reply` that are none of `known`, as written, once each. */
export function unknownPrices(reply: string, known: readonly Money[]): string[] {
  const percents = [...reply.matchAll(/(\d{1,2}(?:[.,]\d)?)\s?[%％]/g)].map(m => Number(m[1].replace(',', '.')))
  const isKnown = (m: Money) => known.some(k => {
    if (k.currency && m.currency && k.currency !== m.currency) return false
    const same = (x: number) => Math.abs(x - m.amount) < 0.01 || (Number.isInteger(m.amount) && Math.round(x) === m.amount)
    // "a 10% deposit (38 euros)", and the rest of it.
    return same(k.amount) || percents.some(p => same((k.amount * p) / 100) || same((k.amount * (100 - p)) / 100))
  })
  return [...new Set(moneyIn(reply).filter(m => m.amount > 0 && !isKnown(m)).map(m => m.text))]
}
