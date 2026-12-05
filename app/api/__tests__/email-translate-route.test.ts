import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

// POST /api/email/translate — an incoming email in the reader's language.

const sent = vi.hoisted(() => ({ calls: [] as Array<{ system: string; user: string }> }))

vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({ error: null, supabase: {}, tenant_id: 'T1', user: { id: 'U1' }, status: 200 }),
}))
vi.mock('@/lib/ai-guard', async (orig) => {
  const real = await orig<typeof import('@/lib/ai-guard')>()
  return { ...real, aiBudgetDenied: async () => null }
})
vi.mock('@/lib/ai/anthropic-client', () => ({
  createMessageWithRetry: vi.fn(async (p: { system: string; messages: Array<{ content: string }> }) => {
    sent.calls.push({ system: p.system, user: p.messages[0].content })
    return { content: [{ type: 'text', text: '{"source_language":"Spanish","translation":"Hello, the price for 4 on 13 March?"}' }] }
  }),
  replyText: (r: { content: Array<{ text: string }> }) => r.content.map(c => c.text).join(''),
  isAiServiceError: () => false,
  getUserFriendlyError: () => ({ message: 'x', status: 500 }),
}))

import { POST } from '@/app/api/email/translate/route'

const post = (body: unknown) => POST(new NextRequest('http://x/api/email/translate', { method: 'POST', body: JSON.stringify(body) }))

beforeEach(() => { sent.calls.length = 0 })

describe('POST /api/email/translate', () => {
  it('translates only the new part, into the language asked for', async () => {
    const res = await post({ text: 'Hola, ¿precio para 4 el 13 de marzo?\n\nEl sáb, 28 nov 2026, Us <u@x.com> escribió:\n> Dear Ana', target: 'en' })
    const data = await res.json()
    expect(data).toEqual({ success: true, translation: 'Hello, the price for 4 on 13 March?', source_language: 'Spanish', target: 'en', trimmed: true })
    expect(sent.calls[0].user).toBe('Hola, ¿precio para 4 el 13 de marzo?')
    expect(sent.calls[0].system).toContain('read them in English')
  })

  it('reads in another language when asked', async () => {
    await post({ text: 'Hola', target: 'ja' })
    expect(sent.calls[0].system).toContain('read them in Japanese')
  })

  it('an empty email is refused, nothing spent', async () => {
    expect((await post({ text: '  ' })).status).toBe(400)
    expect(sent.calls).toHaveLength(0)
  })

  it('a very long email is refused', async () => {
    expect((await post({ text: 'a'.repeat(15_001) })).status).toBe(413)
  })
})
