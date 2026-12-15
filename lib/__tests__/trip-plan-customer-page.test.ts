import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { cityName, cleanDay, daysFromParsed, planCities } from '@/lib/trip-plans/core'

// Found on the live app, 2026-12-15.
describe('the customer’s plan page', () => {
  it('every customer page address is shown without the staff menu', () => {
    const shell = readFileSync('app/ClientShell.tsx', 'utf8')
    const hosts = readFileSync('lib/customer-page/hosts.ts', 'utf8')
    const prefixes = [...hosts.match(/CUSTOMER_PREFIXES = \[(.*?)\]/)![1].matchAll(/'([^']+)'/g)].map(m => m[1])
      .filter(p => !p.startsWith('/api/') && p !== '/_next/')
    expect(prefixes).toContain('/p/')
    const bare = shell.match(/TOKEN_PREFIXES = \[(.*?)\]/)![1]
    for (const p of prefixes) expect(bare, p).toContain(`'${p}'`)
  })
  it('cities are names, not codes', () => {
    expect(cityName('CAI')).toBe('Cairo')
    expect(cityName('CAI/ALX')).toBe('Cairo/Alexandria')
    expect(cityName('Sharm El Sheikh')).toBe('Sharm El Sheikh')
    expect(cityName('XYZ')).toBe('XYZ')
    expect(cleanDay({ city: 'LXR', overnight: 'ASW' })).toMatchObject({ city: 'Luxor', overnight: 'Aswan' })
    expect(planCities(daysFromParsed([{ dayNumber: 1, city: 'CAI' }, { dayNumber: 2, city: 'LXR' }]))).toEqual(['Cairo', 'Luxor'])
  })
  it('knows every code the AI is given', () => {
    const codes = readFileSync('app/api/pricing-grid/parse/route.ts', 'utf8').match(/CITY CODES: (.*)/)![1]
    for (const pair of codes.split(', ')) {
      const [code, name] = pair.split('=')
      expect(cityName(code)).toBe(name.trim())
    }
  })
})
