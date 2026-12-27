import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { TECH_PROVIDER, TECH_PROVIDER_MEANS } from '../meta-tech-provider'

describe('how we say we are a Tech Provider', () => {
  it('claims neither a partnership nor a badge of Meta', () => {
    expect(`${TECH_PROVIDER} ${TECH_PROVIDER_MEANS}`).not.toMatch(/partner|meta verified|certified|endorse/i)
  })

  it.each(['app/page.tsx', 'app/(public)/integrations/page.tsx', 'app/settings/whatsapp/page.tsx', 'lib/seo/llms.ts'])('%s uses the one wording', file => {
    expect(readFileSync(file, 'utf8')).toMatch(/\bTECH_PROVIDER\b/)
  })
})
