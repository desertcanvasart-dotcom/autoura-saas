// Copilot replies default to the customer's language (docs/plans/CUSTOMER-LANGUAGE.md, stage C).
import { describe, it, expect } from 'vitest'
import { buildPrompt } from '@/lib/copilot-suggest'
import { customerReplyLanguage, replyLanguageLine } from '@/lib/customer-language/reply-language'

type Row = Record<string, unknown>
/** A stand-in database: the latest quote's language and the client card's. */
function db(quote: Row | null, client: Row | null, calls: string[] = []) {
  return {
    from(table: string) {
      const b: Row = {}
      const chain = () => b
      Object.assign(b, { select: chain, eq: (c: string, v: unknown) => { calls.push(`${table}.${c}=${v}`); return b }, order: chain, limit: chain })
      b.maybeSingle = async () => ({ data: table === 'b2c_quotes' ? quote : client, error: null })
      return b
    },
  } as never
}

describe('the customer’s reply language', () => {
  it('is the latest quote’s language, else the client card’s, else none', async () => {
    expect(await customerReplyLanguage(db({ customer_language: 'es' }, { preferred_language: 'French' }), 't1', 'c1')).toBe('es')
    expect(await customerReplyLanguage(db({ customer_language: 'en' }, { preferred_language: 'Français' }), 't1', 'c1')).toBe('fr')
    expect(await customerReplyLanguage(db(null, { preferred_language: 'Korean' }), 't1', 'c1')).toBe('ko')
    expect(await customerReplyLanguage(db(null, { preferred_language: 'English' }), 't1', 'c1')).toBeNull()
    expect(await customerReplyLanguage(db(null, { preferred_language: 'Klingon' }), 't1', 'c1')).toBeNull()
    // A supplier or an unknown sender has no client: nothing is looked up.
    const calls: string[] = []
    expect(await customerReplyLanguage(db({ customer_language: 'es' }, null, calls), 't1', null)).toBeNull()
    expect(calls).toEqual([])
  })

  it('reads only this company’s rows', async () => {
    const calls: string[] = []
    await customerReplyLanguage(db(null, { preferred_language: 'German' }, calls), 't1', 'c1')
    expect(calls).toEqual(expect.arrayContaining(['b2c_quotes.tenant_id=t1', 'clients.tenant_id=t1']))
  })

  it('a failed lookup gives no language, not an error', async () => {
    const broken = { from: () => { throw new Error('down') } } as never
    expect(await customerReplyLanguage(broken, 't1', 'c1')).toBeNull()
  })
})

describe('Copilot’s request', () => {
  const ctx = { transcript: 'Customer: Hi, is the cruise still free?', latestInboundText: 'Hi, is the cruise still free?', latestInboundSubject: 'Cruise', threadSubject: 'Cruise' }
  const base = { businessName: 'Atlas', tone: 'professional' as const, ctx, retrievalContext: '', count: 2, parentDraftId: null, instruction: null }

  it('names the language on WhatsApp and email, also under a company’s own prompt', () => {
    const line = replyLanguageLine('es')
    expect(line).toContain('Spanish')
    for (const channel of ['whatsapp', 'email'] as const) {
      expect(buildPrompt({ ...base, channel, customerLanguage: 'es' }).userPromptParts.join('\n')).toContain(line)
    }
    expect(buildPrompt({ ...base, channel: 'email', customerLanguage: 'es', tenantSystemPrompt: 'Our own rules.' }).userPromptParts.join('\n')).toContain(line)
  })

  it('adds nothing when the language is not known', () => {
    for (const channel of ['whatsapp', 'email'] as const) {
      expect(buildPrompt({ ...base, channel }).userPromptParts.join('\n')).not.toContain('reads in')
    }
  })
})
