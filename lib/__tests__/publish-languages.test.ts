import { describe, it, expect } from 'vitest'
import { RTL_LANGUAGES, WRITTEN_LANGUAGES, isWrittenLanguage, languageLabel, siteLanguagesProblem } from '@/lib/publish/languages'
import { SUPPORTED_LANGUAGES as ENGINE_LANGUAGES } from '@/lib/publish/engine/fact-check'
import { SUPPORTED_LANGUAGES as INTERFACE_LANGUAGES } from '@/sites/i18n/strings'

// ============================================================================
// Which languages a website may be in (migrations 440, 477; owner decision
// "Allow 3+ languages", Travel2Egypt 2026-11-29). The same rule as the
// database CHECK: English first, two-letter codes, none twice, never RTL.
// ============================================================================

describe('site languages', () => {
  it('English alone, English plus one, and English plus several are all fine', () => {
    for (const ok of [['en'], ['en', 'fr'], ['en', 'es', 'ja'], ['en', 'fr', 'es', 'de', 'it']]) expect(siteLanguagesProblem(ok), ok.join()).toBeNull()
  })
  it('English first, each once, two-letter codes, no right-to-left, a sensible ceiling', () => {
    expect(siteLanguagesProblem([])).toMatch(/English comes first/)
    expect(siteLanguagesProblem(['es', 'en'])).toMatch(/English comes first/)
    expect(siteLanguagesProblem(['en', 'es', 'en'])).toMatch(/once/)
    expect(siteLanguagesProblem(['en', 'ES'])).toMatch(/two-letter/)
    expect(siteLanguagesProblem(['en', 'he'])).toMatch(/Hebrew is written right to left/)
    expect(siteLanguagesProblem(['en', 'fr', 'es', 'de', 'it', 'pt', 'nl', 'ru', 'pl'])).toMatch(/At most 8/)
    expect(siteLanguagesProblem(null)).toMatch(/two-letter/)
  })
  it('matches the database rule\'s right-to-left list', () => {
    expect([...RTL_LANGUAGES]).toEqual(['ar', 'he', 'fa', 'ur', 'yi', 'ps', 'sd', 'ug', 'dv', 'ku'])
  })
  it('the written languages are exactly those the engine checks and the hosted site has words for', () => {
    expect([...WRITTEN_LANGUAGES].sort()).toEqual(Object.keys(ENGINE_LANGUAGES).sort())
    expect([...WRITTEN_LANGUAGES].sort()).toEqual([...INTERFACE_LANGUAGES].sort())
    expect(isWrittenLanguage('es')).toBe(true)
    expect(isWrittenLanguage('ja')).toBe(false)
    expect(languageLabel('ja')).toBe('Japanese')
  })
})
