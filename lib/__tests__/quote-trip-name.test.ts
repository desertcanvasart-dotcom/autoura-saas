import { describe, it, expect } from 'vitest'
import fs from 'fs'
import { quoteTripName } from '@/lib/quotes/trip-name'

// A quote said its tour twice: "Giza … Day Tour — Giza … Day Tour - Standard"
// (live approvals check, 2026-12-02). The tour is said once now.
describe('quoteTripName', () => {
  const tour = 'Giza, Memphis & Saqqara: Private Day Tour'
  it('a variation named after its tour is used on its own', () => {
    expect(quoteTripName(tour, `${tour} - Standard`)).toBe(`${tour} - Standard`)
    expect(quoteTripName(tour, tour)).toBe(tour)
    expect(quoteTripName(tour, `  giza, memphis &  saqqara: private day tour (Luxury) `)).toBe('giza, memphis &  saqqara: private day tour (Luxury)')
  })
  it('a short variation name still follows the tour', () => {
    expect(quoteTripName(tour, 'Standard')).toBe(`${tour} — Standard`)
  })
  it('either missing', () => {
    expect(quoteTripName(tour, null)).toBe(tour)
    expect(quoteTripName(null, 'Standard')).toBe('Standard')
    expect(quoteTripName(' ', '')).toBeNull()
  })
  it('the agent quote and the B2B calculator both use it', () => {
    for (const f of ['lib/agents/quotes.ts', 'app/api/b2b/quotes/route.ts']) {
      const s = fs.readFileSync(f, 'utf8')
      expect(s, f).toContain('quoteTripName(')
      expect(s, f).not.toMatch(/variation_name\]\.filter\(Boolean\)\.join/)
    }
  })
})
