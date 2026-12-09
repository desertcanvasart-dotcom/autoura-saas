import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  codeChannel, emailMatches, myTripsUrl, normalizeIdentity, phoneMatches, phoneSearchPattern, travellerAccountsOn, travellerCookieName,
} from '@/lib/traveller-accounts'
import { tripPhaseOn } from '@/lib/traveller-trips'
import { isCustomerPath } from '@/lib/customer-page/hosts'
import { storedLookSchema } from '@/lib/customer-page/look'

describe('what a traveller types', () => {
  it('an email, lower-cased', () => {
    expect(normalizeIdentity('  Anna.Becker@Example.COM ')).toEqual({ ok: true, identity: { kind: 'email', value: 'anna.becker@example.com' } })
    expect(normalizeIdentity('anna@').ok).toBe(false)
  })
  it('a number with its country code, as digits', () => {
    expect(normalizeIdentity('+44 7700 900-123')).toEqual({ ok: true, identity: { kind: 'phone', value: '447700900123' } })
    expect(normalizeIdentity('0044 7700 900123')).toEqual({ ok: true, identity: { kind: 'phone', value: '447700900123' } })
    expect(normalizeIdentity('07700 900123').ok).toBe(false)
    expect(normalizeIdentity('').ok).toBe(false)
  })
})

describe('matching is exact', () => {
  it('emails match only exactly, case aside', () => {
    expect(emailMatches(' Anna@Example.com', 'anna@example.com')).toBe(true)
    expect(emailMatches('anna@example.com.au', 'anna@example.com')).toBe(false)
    expect(emailMatches(null, 'anna@example.com')).toBe(false)
  })
  it('numbers match in any format, local ones with the company country', () => {
    expect(phoneMatches('+44 7700 900123', '447700900123', null)).toBe(true)
    expect(phoneMatches('010 0123 4567', '201001234567', 'Egypt')).toBe(true)
    expect(phoneMatches('+44 7700 900124', '447700900123', null)).toBe(false)
    expect(phoneMatches('', '447700900123', null)).toBe(false)
  })
  it('the database search only narrows: last 9 digits, any formatting between', () => {
    expect(phoneSearchPattern('447700900123')).toBe('%7%0%0%9%0%0%1%2%3%')
  })
})

describe('one company at a time', () => {
  it('a cookie per company', () => {
    const a = travellerCookieName('11111111-1111-1111-1111-111111111111')
    const b = travellerCookieName('22222222-2222-2222-2222-222222222222')
    expect(a).not.toBe(b)
    expect(a).toMatch(/^autoura_traveller_[0-9a-f]{32}$/)
  })
  it('off unless the company turns it on (decision 3)', () => {
    expect(travellerAccountsOn(null)).toBe(false)
    expect(travellerAccountsOn({ travellerAccounts: 'yes' })).toBe(false)
    expect(travellerAccountsOn({ travellerAccounts: true })).toBe(true)
    expect(storedLookSchema.strict().safeParse({ travellerAccounts: true }).success).toBe(true)
  })
  it('the sign-in address: the trip address, else the app with the company id', () => {
    expect(myTripsUrl('https://trips.example.org/', 'id1', true)).toBe('https://trips.example.org/my-trips')
    expect(myTripsUrl('https://getautoura.net', 'id1', false)).toBe('https://getautoura.net/my-trips/id1')
  })
  it('a trip address serves the sign-in and its APIs, nothing else new', () => {
    for (const p of ['/my-trips', '/my-trips/abc', '/api/traveller-auth/code', '/api/traveller/open']) expect(isCustomerPath(p), p).toBe(true)
    expect(isCustomerPath('/my-tripsx')).toBe(false)
  })
})

describe('codes (decision 8)', () => {
  it('email codes always; WhatsApp codes only once the code template is set', () => {
    expect(codeChannel('email', false)).toBe('email')
    expect(codeChannel('phone', false)).toBe(null)
    expect(codeChannel('phone', true)).toBe('whatsapp')
  })
})

describe('phases', () => {
  it('now, coming up, past by the trip dates', () => {
    expect(tripPhaseOn('2026-12-01', '2026-12-10', '2026-12-09')).toBe('now')
    expect(tripPhaseOn('2026-12-10', '2026-12-20', '2026-12-09')).toBe('upcoming')
    expect(tripPhaseOn('2026-11-01', '2026-11-10', '2026-12-09')).toBe('past')
    expect(tripPhaseOn(null, null, '2026-12-09')).toBe('upcoming')
    expect(tripPhaseOn('2026-12-09', null, '2026-12-09')).toBe('now')
  })
})

describe('the routes keep the rules', () => {
  const src = (p: string) => readFileSync(p, 'utf8')
  it('a code goes only to someone the company knows, with the same answer for everyone', () => {
    const r = src('app/api/traveller-auth/code/route.ts')
    expect(r.indexOf('travellerSignInLimited(')).toBeLessThan(r.indexOf('identityKnown('))
    expect(r.indexOf('identityKnown(')).toBeLessThan(r.indexOf("from('traveller_accounts').upsert"))
    expect(r.slice(r.indexOf('identityKnown('))).not.toMatch(/success: false[^\n]*traveller/i)
  })
  it('opening a trip works the list out again, then makes the link', () => {
    const r = src('app/api/traveller/open/route.ts')
    expect(r.indexOf('loadTravellerTrips(')).toBeLessThan(r.indexOf('mintOrReusePassengerLink('))
    expect(r).toMatch(/passengerId: booking\.role === 'lead' \? null : booking\.passengerId/)
  })
  it('every trip query is limited to the one company', () => {
    const lib = src('lib/traveller-trips.ts')
    const froms = lib.match(/\.from\((?!'tenants')[^)]+\)/g) ?? []
    const scoped = lib.match(/\.from\((?!'tenants')[^)]+\)\s*\.select\([^)]*\)\s*\.eq\('tenant_id', tenantId\)/g) ?? []
    expect(froms.length).toBeGreaterThan(0)
    expect(scoped.length).toBe(froms.length)
  })
})
