import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

// "Plan first" on the Quote Builder: pasted text and an uploaded image, PDF
// or Word file can become a trip plan (no price), as Parse does in the inbox.
const panel = readFileSync('app/pricing-grid/components/InputPanel.tsx', 'utf8')
const grid = readFileSync('app/pricing-grid/page.tsx', 'utf8')

describe('Plan first on the Quote Builder', () => {
  it('pasted text goes to a trip plan, not to pricing', () => {
    expect(panel).toMatch(/onClick=\{\(\) => \{ if \(text\.trim\(\)\) \{ onPlanFirst\(text\)/)
  })
  it('an uploaded file is read first, then its text goes to a trip plan', () => {
    expect(panel).toContain("onClick={() => handleFileUpload('plan')}")
    const read = panel.indexOf('await readFileText(uploadedFile)')
    const toPlan = panel.indexOf("if (mode === 'plan' && onPlanFirst) { onPlanFirst(rawText); return }")
    expect(read).toBeGreaterThan(0)
    expect(toPlan).toBeGreaterThan(read)
    expect(toPlan).toBeLessThan(panel.indexOf('await onParseDays(rawText)'))
  })
  it('the grid hands the text and its client to the plan page', () => {
    expect(grid).toContain('onPlanFirst={planFirst}')
    expect(grid).toMatch(/const planFirst = \(text: string\) => \{\s*const handoff = stashConversation\(text\)/)
    expect(grid).toContain("router.push(`/trip-plans/new?${params.toString()}`)")
    expect(grid).toContain("if (config.clientId) params.set('clientId', config.clientId)")
  })
})
