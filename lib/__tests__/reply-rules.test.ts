import { describe, it, expect, vi } from 'vitest'
import { buildPrompt } from '@/lib/copilot-suggest'
import { loadReplyRulesBlock, replyRules, replyRulesBlock } from '@/lib/ai/reply-rules'
import { itineraryRules, type WritingRuleRow } from '@/lib/ai/day-writer'

// Writing Rules for Emails and WhatsApp reach the AI that writes replies.

const rule = (name: string, appliesTo: string[] | null, extra: Partial<WritingRuleRow> = {}): WritingRuleRow => ({
  name, description: `${name} description`, rule_type: 'prefer', priority: 5,
  applies_to: appliesTo, applies_to_tiers: null, examples: null, ...extra,
})

const rules = [
  rule('Sign off warmly', ['email'], { rule_type: 'enforce', priority: 9, examples_json: { good: ['Warm regards from the Nile'], bad: ['Regards'] } }),
  rule('Short lines', ['whatsapp'], { priority: 7 }),
  rule('British spelling', ['all'], { priority: 3 }),
  rule('No exclamation marks', null, { rule_type: 'avoid', priority: 8 }),
  rule('Day titles', ['itinerary']),
  rule('', ['email']),
]

describe('which rules a reply follows', () => {
  it('emails: email and All rules, strongest first; never itinerary-only ones', () => {
    expect(replyRules(rules, 'email').map(r => r.name)).toEqual(['Sign off warmly', 'No exclamation marks', 'British spelling'])
  })
  it('WhatsApp: WhatsApp and All rules', () => {
    expect(replyRules(rules, 'whatsapp').map(r => r.name)).toEqual(['No exclamation marks', 'Short lines', 'British spelling'])
  })
  it('itineraries still ignore email and WhatsApp rules', () => {
    expect(itineraryRules(rules, 'standard').map(r => r.name)).not.toContain('Sign off warmly')
    expect(itineraryRules(rules, 'standard').map(r => r.name)).not.toContain('Short lines')
  })
})

describe('the rules as the AI reads them', () => {
  const block = replyRulesBlock(rules, 'email')
  it('names the channel, groups by kind and carries examples', () => {
    expect(block).toContain("THE COMPANY'S WRITING RULES FOR EMAILS")
    expect(block).toContain('MUST follow:\n- Sign off warmly: Sign off warmly description Write like: "Warm regards from the Nile". Not like: "Regards".')
    expect(block).toContain('AVOID:\n- No exclamation marks')
    expect(block).not.toContain('Short lines')
    expect(block).not.toContain('HOUSE STYLE')
    expect(block).toContain('never allow inventing prices')
  })
  it('is empty when the company has no rules for the channel', () => {
    expect(replyRulesBlock([rule('Day titles', ['itinerary'])], 'whatsapp')).toBe('')
    expect(replyRulesBlock([], 'email')).toBe('')
  })
})

describe('Suggest Reply sends them', () => {
  const ctx = { transcript: 'Customer: Is the cruise free?', latestInboundText: 'Is the cruise free?', latestInboundSubject: 'Cruise', threadSubject: 'Cruise' }
  const base = { businessName: 'Atlas', tone: 'professional' as const, ctx, retrievalContext: '', count: 2, parentDraftId: null, instruction: null }
  it('on WhatsApp, by email, and under a company prompt', () => {
    for (const channel of ['whatsapp', 'email'] as const) {
      const text = replyRulesBlock(rules, channel)
      expect(buildPrompt({ ...base, channel, writingRules: text }).userPromptParts.join('\n')).toContain(text)
    }
    const text = replyRulesBlock(rules, 'email')
    expect(buildPrompt({ ...base, channel: 'email', tenantSystemPrompt: 'Our own prompt.', writingRules: text }).userPromptParts.join('\n')).toContain(text)
  })
  it('and nothing when there are none', () => {
    expect(buildPrompt({ ...base, channel: 'email' }).userPromptParts.join('\n')).not.toContain('WRITING RULES')
  })
})

describe('reading them', () => {
  const client = (result: { data: unknown; error: unknown }) => {
    const calls: unknown[][] = []
    let eqs = 0
    const q = { select: () => q, eq: (...a: unknown[]) => { calls.push(a); eqs++; return eqs === 2 ? Promise.resolve(result) : q } }
    return { client: { from: (t: string) => { calls.push(['from', t]); return q } }, calls }
  }
  it('only the company\'s active rules', async () => {
    const { client: c, calls } = client({ data: rules, error: null })
    expect(await loadReplyRulesBlock(c, 't1', 'whatsapp')).toContain('Short lines')
    expect(calls[0]).toEqual(['from', 'writing_rules'])
    expect(calls).toContainEqual(['tenant_id', 't1'])
    expect(calls).toContainEqual(['is_active', true])
  })
  it('a failed read writes without rules', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { client: c } = client({ data: null, error: { message: 'down' } })
    expect(await loadReplyRulesBlock(c, 't1', 'email')).toBe('')
  })
})
