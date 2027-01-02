import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SAME_ANSWER, checkLoginCode, normalizeIdentity } from '@/lib/traveller-accounts'
import { TRAVELLER_SLOW_DOWN } from '@/lib/traveller-rate-limits'
import {
  SIGN_IN_ANSWERS_ES, browserLanguage, codeEmail, signInAnswer, signInWords, travellerPageWords,
} from '@/lib/customer-language/traveller-page-words'

const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort()

describe('the small traveller pages in Spanish', () => {
  it('says everything in both languages, with the same blanks to fill', () => {
    for (const [en, es] of [[travellerPageWords('en'), travellerPageWords('es')], [signInWords('en'), signInWords('es')]] as Record<string, string>[][]) {
      expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort())
      for (const k of Object.keys(en)) {
        expect(es[k], k).toBeTruthy()
        expect(slots(es[k]), k).toEqual(slots(en[k]))
      }
    }
  })

  it('My trips follows the browser, English on any doubt', () => {
    expect(browserLanguage('es-ES,es;q=0.9,en;q=0.8')).toBe('es')
    expect(browserLanguage('en-GB,es;q=0.9')).toBe('en')
    expect(browserLanguage('en;q=0.5,es;q=0.9')).toBe('es')
    expect(browserLanguage('ca-ES,es;q=0.9,en;q=0.8')).toBe('es')
    expect(browserLanguage('es;q=0,en')).toBe('en')
    expect(browserLanguage('de-DE')).toBe('en')
    expect(browserLanguage(null)).toBe('en')
  })

  // An answer reworded in English would silently stop being translated.
  it('every sign-in answer has its Spanish', () => {
    const said = new Set<string>([SAME_ANSWER, TRAVELLER_SLOW_DOWN])
    for (const step of ['code', 'verify']) {
      const src = readFileSync(`app/api/traveller-auth/${step}/route.ts`, 'utf8')
      for (const m of src.matchAll(/signInAnswer\('([^']+)'/g)) said.add(m[1])
      expect(src).not.toMatch(/error: '/)
    }
    for (const typed of ['', 'a@b', '12345']) {
      const r = normalizeIdentity(typed)
      if (!r.ok) said.add(r.error)
    }
    const now = new Date('2027-01-01T00:00:00Z')
    const row = { id: 'x', code_hash: '0'.repeat(64), expires_at: '2027-01-01T00:05:00Z', attempts: 0, used_at: null }
    for (const [r, code] of [[null, '123456'], [{ ...row, expires_at: '2026-12-31T00:00:00Z' }, '123456'], [{ ...row, attempts: 99 }, '123456'], [row, '1'], [row, '123456']] as const) {
      const c = checkLoginCode(r, code, 'account', now)
      if (!c.ok) said.add(c.error)
    }
    expect(said.size).toBeGreaterThan(12)
    for (const s of said) expect(SIGN_IN_ANSWERS_ES[s], s).toBeTruthy()
    expect(signInAnswer(SAME_ANSWER, 'en')).toBe(SAME_ANSWER)
  })

  it('the code email', () => {
    expect(codeEmail('en', 'A & B', 'A &amp; B', '123456').subject).toBe('Your A & B sign-in code: 123456')
    const es = codeEmail('es', 'A & B', 'A &amp; B', '123456')
    expect(es.subject).toContain('123456')
    expect(es.html).toContain('A &amp; B')
    expect(es.html).not.toMatch(/Your|minutes\b/)
  })

  it('the forms do not carry the wording into the browser', () => {
    for (const f of ['app/my-trips/SignInForm.tsx', 'app/my-trips/SignOutButton.tsx']) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/import \{[^}]*\} from '@\/lib\/customer-language/)
    }
  })
})
