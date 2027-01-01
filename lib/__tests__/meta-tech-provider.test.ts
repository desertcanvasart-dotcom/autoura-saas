import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { TECH_PROVIDER, TECH_PROVIDER_LINE, TECH_PROVIDER_MEANS } from '../meta-tech-provider'

describe('how we say we are a Tech Provider', () => {
  it('claims neither a partnership nor a badge of Meta', () => {
    expect(TECH_PROVIDER_LINE).toBe(`Autoura is a ${TECH_PROVIDER}.`)
    expect(`${TECH_PROVIDER} ${TECH_PROVIDER_MEANS}`).not.toMatch(/partner|meta verified|certified|endorse/i)
  })

  it('says on the home page that the number is the agency’s own, and never as Meta’s recommendation', () => {
    const home = readFileSync('app/page.tsx', 'utf8')
    expect(home.match(/\{w\(TECH_PROVIDER\)\}/g)).toHaveLength(2) // the label and the section, in the page's language
    expect(home).toContain('id="whatsapp"')
    expect(home).not.toMatch(/meta partner|(approved|recommended|reviewed|certified) by meta/i)
  })

  it.each(['app/page.tsx', 'app/(public)/integrations/page.tsx', 'app/settings/whatsapp/page.tsx', 'lib/seo/llms.ts'])('%s uses the one wording', file => {
    expect(readFileSync(file, 'utf8')).toMatch(/\bTECH_PROVIDER(_LINE)?\b/)
  })
})
