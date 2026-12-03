import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { buildPrompt, fillTenantPrompt, readDraftReply, DRAFT_REQUESTED } from '@/lib/copilot-suggest'

// A company's own email-copilot system prompt (migration 474).

const ctx = {
  transcript: 'Customer (a@b.com):\nHello',
  latestInboundText: 'Hello, a family of 4, pyramids on 13 March',
  latestInboundSubject: 'Pyramids tour',
  threadSubject: 'Pyramids tour',
}
const base = {
  businessName: 'Travel to Egypt',
  channel: 'email' as const,
  tone: 'friendly' as const,
  ctx,
  retrievalContext: '[FAQ] Child rate: 50%',
  count: 2,
  parentDraftId: null,
  instruction: null,
}

describe('buildPrompt — company system prompt', () => {
  it('uses the built-in prompt when none is set', () => {
    const { systemPrompt } = buildPrompt(base)
    expect(systemPrompt).toContain('You are an AI reply assistant for a travel agency named "Travel to Egypt"')
    expect(systemPrompt).toContain('Do NOT invent prices')
    expect(systemPrompt).toContain('Generate exactly 2 distinct draft options')
  })

  it('treats a blank prompt as unset', () => {
    const { systemPrompt } = buildPrompt({ ...base, tenantSystemPrompt: '   \n ' })
    expect(systemPrompt).toContain('You are an AI reply assistant')
  })

  it('uses the company prompt verbatim with the placeholders filled', () => {
    const { systemPrompt } = buildPrompt({
      ...base,
      tenantSystemPrompt: 'Write for {{COMPANY_NAME}} in a {{ TONE }} voice.\n\n## RATES\n\n{{RATES_BLOCK}}\n',
      ratesBlock: 'Tour: Giza (template t1)\nPublic rate, per person, EUR, lowest season: 4 pax 74',
    })
    expect(systemPrompt).toBe('Write for Travel to Egypt in a friendly voice.\n\n## RATES\n\nTour: Giza (template t1)\nPublic rate, per person, EUR, lowest season: 4 pax 74\n')
    expect(systemPrompt).not.toContain('You are an AI reply assistant')
  })

  it('an empty RATES block leaves nothing behind', () => {
    expect(fillTenantPrompt('A {{RATES_BLOCK}} B', { businessName: 'X', tone: 'formal', ratesBlock: '' })).toBe('A  B')
  })

  it('keeps the knowledge results in the user prompt either way', () => {
    const own = buildPrompt({ ...base, tenantSystemPrompt: 'Own prompt' })
    expect(own.userPromptParts.join('\n')).toContain('[FAQ] Child rate: 50%')
    expect(own.userPromptParts.join('\n')).toContain('Latest email to reply to')
  })

  it('never applies the company prompt to WhatsApp', () => {
    const { systemPrompt } = buildPrompt({ ...base, channel: 'whatsapp', tenantSystemPrompt: 'Own prompt' })
    expect(systemPrompt).toContain('draft WhatsApp replies')
  })
})

describe('readDraftReply', () => {
  it('NO_DRAFT: is a skip with its one-line reason', () => {
    expect(readDraftReply('NO_DRAFT: supplier email\n', { plainTextAllowed: true })).toEqual({ kind: 'skip', reason: 'supplier email' })
    expect(readDraftReply('NO_DRAFT:', { plainTextAllowed: false })).toEqual({ kind: 'skip', reason: 'not a travel enquiry' })
  })

  it('the built-in JSON shape still reads, fenced or not', () => {
    const r = readDraftReply('```json\n{"drafts":[{"body":"Hi"}],"escalate":{"needed":false}}\n```', { plainTextAllowed: false })
    expect(r).toMatchObject({ kind: 'drafts', drafts: [{ body: 'Hi' }] })
  })

  it('under a company prompt, plain text is the one draft', () => {
    expect(readDraftReply('Dear Anna,\n\nThank you…', { plainTextAllowed: true }))
      .toEqual({ kind: 'drafts', drafts: [{ body: 'Dear Anna,\n\nThank you…', confidence: 'medium' }], escalate: null })
  })

  it('under the built-in prompt, plain text is still an error', () => {
    expect(() => readDraftReply('Dear Anna', { plainTextAllowed: false })).toThrow()
  })
})

// Suppliers and partners email too (a hotel confirming a deposit was being
// skipped as "not a traveller enquiry"). They get a draft, written as one
// business to another, never with our selling prices.
describe('supplier and partner emails', () => {
  it('the built-in prompts draft for suppliers, on both channels', () => {
    for (const channel of ['email', 'whatsapp'] as const) {
      const { systemPrompt } = buildPrompt({ ...base, channel })
      expect(systemPrompt).toContain('Not every sender is a customer')
      expect(systemPrompt).toContain('never share what we charge our clients')
    }
  })

  it("Travel to Egypt's prompt drafts for suppliers and keeps NO_DRAFT for mail needing no reply", () => {
    const doc = readFileSync(path.join(process.cwd(), 'docs/copilot/copilot-system-prompt-travel2egypt.md'), 'utf8')
    expect(doc).toContain('## Suppliers, partners and existing bookings')
    expect(doc).toContain('Never share the prices in RATES')
    const whenNot = doc.slice(doc.indexOf('## When not to draft'), doc.indexOf('## RATES'))
    expect(whenNot).toContain('NO_DRAFT')
    expect(whenNot).toContain('Suppliers, partners and existing clients always get a draft')
    expect(whenNot).not.toMatch(/\(supplier,/)
    expect(doc).toContain('{{RATES_BLOCK}}')
  })
})

// A person clicking Suggest Reply has decided the email gets a reply: the
// company prompt's NO_DRAFT is for automatic pre-writing only.
describe('a draft a person asked for', () => {
  it('tells the model not to answer NO_DRAFT, under the company prompt', () => {
    const asked = buildPrompt({ ...base, tenantSystemPrompt: 'Own prompt. NO_DRAFT for suppliers.', draftRequested: true })
    expect(asked.userPromptParts.join('\n')).toContain(DRAFT_REQUESTED)
  })
  it('pre-generation keeps the choice to skip', () => {
    const auto = buildPrompt({ ...base, tenantSystemPrompt: 'Own prompt', draftRequested: false })
    expect(auto.userPromptParts.join('\n')).not.toContain(DRAFT_REQUESTED)
  })
})
