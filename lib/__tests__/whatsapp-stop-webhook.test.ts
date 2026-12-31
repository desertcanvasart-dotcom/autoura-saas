import { clientRpc } from './_client-rpc'
import { it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

// ============================================
// Somebody writes STOP: stored, told once, and nothing else answers
// ============================================

type Row = Record<string, unknown>
const h = vi.hoisted(() => ({
  change: 'stopped' as string, broken: false, asked: [] as Record<string, unknown>[], duplicate: false,
  notices: [] as Record<string, unknown>[], other: [] as string[], bells: [] as Record<string, unknown>[], after: [] as Promise<unknown>[],
}))
vi.mock('@/lib/supabase-server', () => ({
  createAdminClient: () => ({
    rpc: async (name: string, args: Row) => {
      if (name !== 'note_whatsapp_consent') return clientRpc({ clients: () => [], insert: () => ({ id: 'c1' }) })(name, args)
      h.asked.push(args)
      return h.broken ? { data: null, error: { message: 'down' } } : { data: h.change, error: null }
    },
    from: (table: string) => {
      let insert = false
      const q: Row = {}
      for (const m of ['select', 'eq', 'in', 'is', 'not', 'or', 'neq', 'gte', 'order', 'limit', 'update', 'upsert']) q[m] = () => q
      q.insert = () => { insert = true; return q }
      const row = table === 'whatsapp_conversations' ? { id: 'conv1', tenant_id: 't1', client_id: 'c1' }
        : table === 'tenants' ? { id: 't1', company_name: 'Nile Co' }
        : table === 'clients' ? { id: 'c1', preferred_language: 'Spanish' }
        : table === 'tenant_features' ? { copilot_pregenerate_enabled: true, group_tours_reply_enabled: true } : null
      const error = insert && table === 'whatsapp_messages' && h.duplicate ? { code: '23505', message: 'duplicate' } : null
      q.maybeSingle = q.single = async () => ({ data: row, error })
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: row ? [row] : [], error }).then(ok)
      return q
    },
  }),
}))
vi.mock('next/server', async orig => ({ ...(await orig<typeof import('next/server')>()), after: (fn: () => unknown) => { h.after.push(Promise.resolve().then(fn)) } }))
vi.mock('twilio', () => ({ default: { validateRequest: () => true } }))
vi.mock('@/lib/ai-guard', () => ({ inboundAiAllowed: async () => true }))
vi.mock('@/lib/whatsapp-blocked', () => ({ inboundIsBlocked: async () => false }))
vi.mock('@/lib/notifications', () => ({ notifyTeam: async (n: Row) => { h.bells.push(n) }, bellSnippet: (s: string) => s }))
vi.mock('@/lib/copilot-suggest', () => ({ generateDraftReplies: async () => { h.other.push('draft') } }))
vi.mock('@/lib/group-tours/auto-reply', () => ({ answerGroupToursOnWhatsApp: async () => { h.other.push('group tours'); return false } }))
vi.mock('@/lib/whatsapp', () => ({
  sendStopNotice: async (m: Row) => { h.notices.push(m); return { success: true, messageId: 'SM' } },
  sendWhatsAppMessage: async () => { h.other.push('message'); return { success: true } },
}))

import { POST } from '@/app/api/whatsapp/webhook/route'

const write = async (Body: string) => {
  const res = await POST(new NextRequest('http://x/api/whatsapp/webhook', {
    method: 'POST', headers: { 'x-twilio-signature': 's', 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ From: 'whatsapp:+15550100', To: 'whatsapp:+15550999', Body, MessageSid: 'SM1' }).toString(),
  }))
  await Promise.all(h.after)
  return res.status
}

beforeEach(() => {
  process.env.TWILIO_AUTH_TOKEN = 't'
  Object.assign(h, { change: 'stopped', broken: false, duplicate: false, asked: [], notices: [], other: [], bells: [], after: [] })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

it('STOP: recorded with its words, one notice in the client’s language, the team hears, and no draft or answer', async () => {
  expect(await write('Stop')).toBe(200)
  expect(h.asked).toEqual([{ p_tenant_id: 't1', p_message_sid: 'SM1', p_stop: true, p_words: 'Stop' }])
  expect(h.notices).toEqual([expect.objectContaining({ tenantId: 't1', to: '+15550100', body: expect.stringContaining('No recibirá más mensajes de WhatsApp de Nile Co') })])
  expect(h.bells.at(-1)).toMatchObject({ tenant_id: 't1', title: expect.stringContaining('asked to stop') })
  expect(h.other).toEqual([])
})

it('the words choose the language before the client’s record does', async () => {
  await write('Abmelden')
  expect(h.notices[0].body).toContain('Sie erhalten keine')
})

it('said a second time, or delivered twice, is not answered again', async () => {
  h.change = 'same'
  h.duplicate = true
  expect(await write('STOP')).toBe(200)
  expect(h.notices).toEqual([])
  expect(h.other).toEqual([])
})

it('a STOP that could not be recorded is asked for again, not lost', async () => {
  h.broken = true
  expect(await write('STOP')).toBe(500)
  expect(h.notices).toEqual([])
})

it('any other message counts as writing to us, and gets its drafts', async () => {
  h.change = 'resumed'
  expect(await write('Can we stop in Luxor?')).toBe(200)
  expect(h.asked).toEqual([{ p_tenant_id: 't1', p_message_sid: 'SM1', p_stop: false }])
  expect(h.notices).toEqual([])
  expect(h.other).toContain('draft')
})
