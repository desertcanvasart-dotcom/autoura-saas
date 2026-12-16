import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  applyLateDefaults, freshConfig, isUntouched, readCompanyDefaults, startingMargin,
} from '@/app/pricing-grid/lib/starting-config'
import type { GridConfig } from '@/app/pricing-grid/types'

// A new quote starts at the company's own markup, however it is started
// (2026-12-07: a company at 30% got 25% from New Quote, a website request, a
// client's page and the B2B/B2C switch).

const builtIn = {
  pax: 2, tier: 'standard', clientType: 'b2c', currency: 'EUR', marginPercent: 25,
  clientName: '', tourName: '', itineraryId: null, partnerId: null, clientId: null,
} as unknown as GridConfig
const at30 = readCompanyDefaults({ default_margin_percent: 30, default_tier: 'deluxe', default_quote_currency: 'USD' })
const unset = readCompanyDefaults({ default_margin_percent: null, default_tier: null, default_quote_currency: null })

describe('the starting markup', () => {
  it('is the company\'s for B2C, and 25% where it has set none', () => {
    expect(startingMargin('b2c', at30)).toBe(30)
    expect(startingMargin('b2c', unset)).toBe(25)
    expect(startingMargin('b2c', null)).toBe(25)
  })
  it('stays 10% for B2B', () => {
    expect(startingMargin('b2b', at30)).toBe(10)
  })
  it('keeps a markup of 0, and reads one sent as text', () => {
    expect(startingMargin('b2c', readCompanyDefaults({ default_margin_percent: 0 }))).toBe(0)
    expect(startingMargin('b2c', readCompanyDefaults({ default_margin_percent: '30.00' }))).toBe(30)
  })
})

describe('a fresh quote', () => {
  it('takes the company\'s tier, markup and currency', () => {
    expect(freshConfig(builtIn, at30)).toMatchObject({ tier: 'deluxe', marginPercent: 30, currency: 'USD' })
  })
  it('keeps what the caller knows', () => {
    expect(freshConfig(builtIn, at30, { currency: 'EUR', clientId: 'c1' })).toMatchObject({ currency: 'EUR', clientId: 'c1', marginPercent: 30 })
  })
  it('started for B2B has the B2B markup', () => {
    expect(freshConfig(builtIn, at30, { clientType: 'b2b' })).toMatchObject({ clientType: 'b2b', marginPercent: 10 })
  })
})

describe('the company\'s values arriving after the quote was started', () => {
  it('replace the built-in ones', () => {
    expect(applyLateDefaults(freshConfig(builtIn, null), builtIn, at30)).toMatchObject({ tier: 'deluxe', marginPercent: 30, currency: 'USD' })
  })
  it('leave a markup typed in the meantime, and B2B', () => {
    expect(applyLateDefaults({ ...builtIn, marginPercent: 18 }, builtIn, at30).marginPercent).toBe(18)
    expect(applyLateDefaults({ ...builtIn, clientType: 'b2b', marginPercent: 25 }, builtIn, at30).marginPercent).toBe(25)
  })
  it('never touch a saved trip', () => {
    const trip = { ...builtIn, itineraryId: 'i1' }
    expect(applyLateDefaults(trip, builtIn, at30)).toBe(trip)
  })
  it('wait for nothing when a draft is being worked on', () => {
    expect(isUntouched(builtIn, 0)).toBe(true)
    expect(isUntouched(builtIn, 3)).toBe(false)
    expect(isUntouched({ ...builtIn, clientName: 'Test' }, 0)).toBe(false)
    expect(isUntouched({ ...builtIn, itineraryId: 'i1' }, 0)).toBe(false)
  })
})

describe('the Quote Builder', () => {
  const page = readFileSync('app/pricing-grid/page.tsx', 'utf8')
  it('has no reset of its own that skips the company\'s values', () => {
    expect(page).not.toContain('...DEFAULT_CONFIG')
    expect(page).not.toContain('setConfig(DEFAULT_CONFIG)')
    // New Quote, a website request, a trip plan, a client or type link, a conversation, someone else's draft.
    expect(page.match(/\bstartFresh\(/g)).toHaveLength(6)
  })
  it('the B2B/B2C switch uses it too', () => {
    expect(readFileSync('app/pricing-grid/components/GridHeader.tsx', 'utf8')).toContain('startingMargin(newType, companyDefaults)')
  })
})
