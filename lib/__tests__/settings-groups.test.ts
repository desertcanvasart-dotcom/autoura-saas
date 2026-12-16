import { describe, it, expect } from 'vitest'
import { SETTINGS_NAV } from '@/lib/nav/config'

// Settings grouped by what each page is for (operator, 2026-12-05): the AI
// agents sit with the seats they hold, suppliers with pricing.
describe('the Settings menu groups', () => {
  const groups = Object.fromEntries(SETTINGS_NAV.map(g => [g.title, g.items.map(i => i.label)]))

  it('has these groups, in this order', () => {
    expect(SETTINGS_NAV.map(g => g.title)).toEqual([
      'Account', 'Company & brand', 'Team & My Company', 'Rates', 'Pricing & suppliers',
      'Trip building', 'Messaging & integrations', 'AI & content',
    ])
  })
  it('AI agents sits with the people and the seats', () => {
    expect(groups['Team & My Company']).toEqual(['Approvals', 'Team & roles', 'Staff directory', 'Departments', 'Seats', 'AI agents'])
  })
  it('supplier network sits with pricing; webhooks with messaging', () => {
    expect(groups['Pricing & suppliers']).toContain('Supplier network')
    expect(groups['Messaging & integrations']).toEqual(['Message templates', 'WhatsApp', 'Google Drive', 'Webhooks'])
  })
  it('every page is listed once, and no address changed', () => {
    const hrefs = SETTINGS_NAV.flatMap(g => g.items.map(i => i.href))
    expect(hrefs).toHaveLength(35)
    expect(new Set(hrefs).size).toBe(35)
    expect(hrefs).toContain('/settings/agents')
  })
})
