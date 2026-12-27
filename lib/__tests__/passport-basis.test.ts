import { describe, it, expect } from 'vitest'
import { higherBasis, passportBasis, unknownNationalityNote } from '@/lib/passport-basis'

describe('EU or non-EU prices from the nationality', () => {
  it('knows the country and the people', () => {
    for (const n of ['Spanish', 'spain', 'ES', 'Swiss', 'Czech Republic', 'French citizen', 'Italian, German', 'EU passport', 'Norwegian']) expect(passportBasis(n), n).toBe('eu')
    for (const n of ['Mexican', 'British', 'United Kingdom', 'American', 'Japan', 'Ukrainian', 'Australia']) expect(passportBasis(n), n).toBe('non_eu')
  })
  it('does not guess', () => {
    for (const n of [null, undefined, '', 'Unknown', '?', 'European', 'Spanish and Mexican', 'French / American']) expect(passportBasis(n), String(n)).toBeNull()
  })
  it('not known: the dearer, and it is said', () => {
    expect(higherBasis(100, 120)).toBe('non_eu')
    expect(higherBasis(120, 100)).toBe('eu')
    expect(higherBasis(100, 100)).toBe('non_eu')
    expect(unknownNationalityNote('non_eu')).toContain('higher, non-EU rates')
  })
})
