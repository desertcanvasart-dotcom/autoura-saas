// Words for the chat, and which catalogue rows a request is closest to. Pure.

import { currencySymbol } from '@/lib/currency-totals'

/** The offer as a message: a draft for the person to read, change and send. */
export function offerMessage(o: { title: string; quantity: number; unitPrice: number; currency: string; customerName?: string | null }): string {
  const fmt = (n: number) => `${currencySymbol(o.currency)}${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
  const total = fmt(Math.round(o.unitPrice * o.quantity * 100) / 100)
  const first = o.customerName?.trim().split(/\s+/)[0]
  const hello = first && /^\p{L}[\p{L}'’-]*$/u.test(first) ? `Hi ${first}, ` : ''
  const sentence = `we can add ${o.title} to your trip for ${total}${o.quantity > 1 ? ` (${o.quantity} × ${fmt(o.unitPrice)})` : ''}.`
  return `${hello}${hello ? sentence : sentence[0].toUpperCase() + sentence.slice(1)} Shall we arrange it for you?`
}

const SMALL = new Set(['with', 'from', 'your', 'tour', 'trip', 'extra', 'visit', 'ticket', 'private', 'entrance', 'person', 'more', 'another'])
const wordsOf = (s: string) =>
  new Set(s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 3 && !SMALL.has(w)).map(w => w.replace(/s$/, '')))

/** The rows sharing the most telling words with what was asked, best first. */
export function closestTo<T extends { title: string }>(items: readonly T[], asked: string, max = 4): T[] {
  const want = wordsOf(asked)
  if (!want.size) return []
  return items
    .map((item, at) => ({ item, at, score: [...wordsOf(item.title)].filter(w => want.has(w)).length }))
    .filter(r => r.score > 0)
    .sort((a, z) => z.score - a.score || a.at - z.at)
    .slice(0, max)
    .map(r => r.item)
}
