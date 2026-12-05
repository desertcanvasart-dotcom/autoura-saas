import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { welcomeText } from '@/lib/trip-page/story'

// A link without the price (migration 501) shows the trip only. Every quote
// page route that would show or act on the price, the booking or the chat
// refuses it; only the page itself and the view count answer.

const ROOT = path.join(__dirname, '..', '..', '..')
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8')

describe('routes a no-price link may not use', () => {
  for (const r of ['accept', 'decline', 'pdf', 'report', 'messages', 'documents/[kind]/[id]']) {
    it(`/api/q/<token>/${r} refuses it`, () => {
      expect(read(`app/api/q/[token]/${r}/route.ts`)).toMatch(/!link \|\| link\.hide_price/)
    })
  }
})

describe('the page', () => {
  const page = read('app/q/[token]/page.tsx')
  it('loads no booking, no chat and shows no price section for it', () => {
    expect(page).toContain('const booked = noPrice ? null :')
    expect(page).toContain('{!booked && !noPrice && <section id="your-price"')
    expect(page).toContain('data.itineraryId && !noPrice ? await readTripThread(')
    expect(page).toContain('{data.itineraryId && !noPrice && (')
    expect(page).toContain("const canAccept = state === 'open' && !noPrice")
  })
  it('the welcome does not promise a price', () => {
    const w = welcomeText({ firstName: 'Ana', travellers: 2, totalDays: 8, cities: ['Cairo'], noPrice: true })
    expect(w?.text).not.toMatch(/price/i)
    expect(w?.text).toContain('everything the trip includes')
  })
})

describe('a no-price visit says nothing about the client\'s quote', () => {
  it('counts on the link only: no status change, no bell', () => {
    expect(read('lib/quotes/quote-page-actions.ts')).toContain('if (!newVisit || link.hide_price) return')
  })
})
