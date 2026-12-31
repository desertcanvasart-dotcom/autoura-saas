import { answersQuery } from '@/lib/quotes/post-asking'
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

// ============================================
// An incomplete quote does not leave by accident
// ============================================
// Every path that turns a saved quote into something a client or a supplier
// acts on — the quote PDF (both routes) and the conversion into a booking —
// must read the quote's own lines and refuse when services have no price,
// unless the caller explicitly allows it. A new path that skips this is the
// regression this test exists to catch.

const ROOT = path.join(__dirname, '..', '..', '..')
/** Client quotes: their lines are the trip's (lib/quotes/quote-prices). */
const GATED = [
  'app/api/quotes/[type]/[id]/pdf/route.ts',
  'app/api/quotes/[type]/[id]/page-link/route.ts',
  'app/api/quotes/b2c/[id]/generate-pdf/route.ts',
  'lib/quotes/send-quote.ts',
  'lib/bookings/book-quote.ts',
]

describe('every quote-delivery path is gated', () => {
  for (const rel of GATED) {
    const src = readFileSync(path.join(ROOT, rel), 'utf8')

    it(`${rel} reads the quote's own lines, and stops when they cannot be read`, () => {
      expect(src).toContain('await loadQuotePrices(')
      expect(src).toMatch(/if \(!prices\.ok\) return/)
      // The snapshot alone is empty on a client quote: it always passed.
      expect(src).not.toContain('quoteCompleteness(')
    })

    it(`${rel} refuses an incomplete quote with 422`, () => {
      expect(src).toMatch(/gapRefusal\(prices\.completeness, (allowsIncomplete\(|allowed|allowIncomplete|input\.allowIncomplete)/)
      const gate = src.slice(src.indexOf('gapRefusal(prices.completeness'))
      expect(gate.slice(0, 500)).toMatch(/status: 422|return answer\(422,/)
    })
  }

  it('the partner PDF reads its saved lines, names them and refuses with 422', () => {
    const src = readFileSync(path.join(ROOT, 'app/api/quotes/b2b/[id]/generate-pdf/route.ts'), 'utf8')
    expect(src).toMatch(/!completeness\.complete && !allowsIncomplete\(/)
    expect(src).toContain('describeGaps(completeness.gaps)')
    expect(src.slice(src.indexOf('!completeness.complete')).slice(0, 800)).toMatch(/status: 422/)
  })
})

describe('the override is explicit', () => {
  it('the PDF routes take it from the query string, the booking from the body', () => {
    const pdf = readFileSync(path.join(ROOT, 'app/api/quotes/[type]/[id]/pdf/route.ts'), 'utf8')
    const b2bPdf = readFileSync(path.join(ROOT, 'app/api/quotes/b2b/[id]/generate-pdf/route.ts'), 'utf8')
    const booking = readFileSync(path.join(ROOT, 'app/api/bookings/from-quote/route.ts'), 'utf8')

    // The query string, however the route names its params object.
    expect(pdf).toMatch(/\.get\('allow_incomplete'\)/)
    expect(b2bPdf).toMatch(/\.get\('allow_incomplete'\)/)
    expect(booking).toContain('allowsIncomplete(body?.allow_incomplete)')
  })

  it('the quote page asks before it overrides', () => {
    const page = readFileSync(path.join(ROOT, 'app/quotes/b2b/[id]/page.tsx'), 'utf8')
    expect(page).toMatch(/postAsking\(answers => fetch\(`[^`]*generate-pdf\$\{answersQuery\(answers\)\}`/)
    expect(answersQuery({ allow_incomplete: true })).toContain('allow_incomplete=true')
    expect(answersQuery({})).not.toContain('allow_incomplete')
    expect(page, 'the operator is asked, not silently overridden').toMatch(/window\.confirm\(/)
  })
})
