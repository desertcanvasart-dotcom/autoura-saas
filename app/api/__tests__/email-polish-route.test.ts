import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

// POST /api/email/polish — notes → a finished email body, never sent.

type Row = Record<string, unknown>
const state = vi.hoisted(() => ({ tables: {} as Record<string, Row[]>, prompts: [] as Array<{ system: string; user: string }> }))

function from(table: string) {
  let rows = [...(state.tables[table] ?? [])]
  const q = {
    select: () => q,
    eq: (c: string, v: unknown) => { rows = rows.filter(r => r[c] === v); return q },
    not: (c: string) => { rows = rows.filter(r => r[c] != null); return q },
    order: () => q,
    limit: () => q,
    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    then: (res: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(res),
  }
  return q
}

vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({ supabase: { from }, tenant_id: 'T1', user: { id: 'U1' }, role: 'member', status: 200 }),
}))
vi.mock('@/lib/ai-guard', () => ({ aiBudgetDenied: async () => null, aiInputTooLong: () => null }))
vi.mock('@/lib/ai/anthropic-client', () => ({
  createMessageWithRetry: vi.fn(async (p: { system: string; messages: Array<{ content: string }> }) => {
    state.prompts.push({ system: p.system, user: p.messages[0].content })
    return { content: [{ type: 'text', text: '{"language":"Spanish","message":"Hola Ana,\\n\\nSon 74 EUR por persona, 95 para dos.\\n\\nUn saludo"}' }] }
  }),
  replyText: (r: { content: Array<{ text: string }> }) => r.content.map(c => c.text).join(''),
  isAiServiceError: () => false,
  getUserFriendlyError: () => ({ message: 'x', status: 500 }),
}))

import { POST } from '@/app/api/email/polish/route'

const post = (body: unknown) => POST(new NextRequest('http://x/api/email/polish', { method: 'POST', body: JSON.stringify(body) }))

beforeEach(() => {
  state.prompts.length = 0
  state.tables = {
    tenants: [{ id: 'T1', company_name: 'Travel to Egypt' }],
    unified_conversations: [
      { id: 'conv-1', tenant_id: 'T1', contact_name: 'Ana' },
      { id: 'conv-x', tenant_id: 'T2', contact_name: 'Other' },
    ],
    email_messages: [
      { tenant_id: 'T1', unified_conversation_id: 'conv-1', gmail_thread_id: 'th-1', direction: 'inbound', body_text: 'Hola, somos 4. ¿Precio?', sent_at: '2026-11-28T09:00:00Z' },
    ],
  }
})

describe('POST /api/email/polish', () => {
  it('polishes with the thread found from the Gmail thread, and flags a number nobody gave', async () => {
    const res = await post({ notes: 'yes 74 eur pp', style: 'friendly', gmail_thread_id: 'th-1', subject: 'Pirámides' })
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(data).toMatchObject({ success: true, language: 'Spanish', style: 'friendly', unsourced_numbers: ['95'] })
    expect(data.message).toContain('Hola Ana')
    expect(state.prompts[0].user).toContain('CUSTOMER: Hola, somos 4')
    expect(state.prompts[0].user).toContain('CUSTOMER NAME: Ana')
  })

  it('a new email (no thread) is polished in the language of the notes', async () => {
    const res = await post({ notes: 'hello, confirming pickup at 8', style: 'short' })
    expect(res.status).toBe(200)
    expect(state.prompts[0].system).toContain('language of the notes')
  })

  it('needs something typed', async () => {
    expect((await post({ notes: '   ' })).status).toBe(400)
  })

  it('never reads another company\'s conversation', async () => {
    expect((await post({ notes: 'hi', conversation_id: 'conv-x' })).status).toBe(404)
  })
})
