import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './fake-inbox-db'

const h = vi.hoisted(() => ({ ai: vi.fn(), send: vi.fn(), bell: vi.fn(), allowed: vi.fn() }))
vi.mock('@/lib/ai/anthropic-client', () => ({ createMessageWithRetry: h.ai, replyText: (r: { text: string }) => r.text }))
vi.mock('@/lib/whatsapp', () => ({ sendWhatsAppMessage: h.send }))
vi.mock('@/lib/notifications', () => ({ notifyTeam: h.bell }))
vi.mock('@/lib/ai-guard', () => ({ inboundAiAllowed: h.allowed }))

import { answerGroupToursOnWhatsApp, answerGroupToursByEmail } from '@/lib/group-tours/auto-reply'

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
const KEY = { copilot_auto_replies: ['tenant_id', 'kind', 'channel', 'conversation_id'] }
const base = (on = true) => ({
  tenants: [{ id: 't1', company_name: 'Acme' }],
  tenant_features: [{ tenant_id: 't1', group_tours_reply_enabled: on, group_tours_url: 'https://sawa.tours', group_tours_message: null }],
})
const wa = { tenantId: 't1', conversationId: 'c1', phoneNumber: '+1', messageSid: 'in1', text: 'Any group tour to the pyramids?' }

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  h.allowed.mockResolvedValue(true)
  h.send.mockResolvedValue({ success: true, messageId: 'out1' })
  h.ai.mockResolvedValue({ text: JSON.stringify({ asks_group_day_tour: true, reply: 'Join us at https://sawa.tours' }) })
})

describe('WhatsApp', () => {
  it('answers, saves it in the chat as automatic, and tells the team', async () => {
    const db = fakeDb(base(), KEY)
    expect(await answerGroupToursOnWhatsApp(db, wa)).toBe(true)
    expect(h.send).toHaveBeenCalledTimes(1)
    expect(db.tables.whatsapp_messages[0]).toMatchObject({ message_sid: 'out1', direction: 'outbound', metadata: { ai_generated: true } })
    expect(db.tables.whatsapp_messages[0].sent_by).toBeUndefined()
    expect(h.bell).toHaveBeenCalledTimes(1)
  })
  it('does nothing, and spends nothing, while switched off', async () => {
    expect(await answerGroupToursOnWhatsApp(fakeDb(base(false), KEY), wa)).toBe(false)
    expect(h.ai).not.toHaveBeenCalled()
  })
  it('answers once, even when two messages arrive together', async () => {
    const db = fakeDb(base(), KEY)
    const both = await Promise.all([answerGroupToursOnWhatsApp(db, wa), answerGroupToursOnWhatsApp(db, { ...wa, messageSid: 'in2' })])
    expect(both.filter(Boolean)).toHaveLength(1)
    expect(h.send).toHaveBeenCalledTimes(1)
  })
  it('stays quiet while a person is talking to them, not after', async () => {
    const chat = (min: number) => ({ ...base(), whatsapp_messages: [{ tenant_id: 't1', conversation_id: 'c1', message_sid: 'o', direction: 'outbound', message_body: 'Hi', sent_at: ago(min) }] })
    expect(await answerGroupToursOnWhatsApp(fakeDb(chat(30), KEY), wa)).toBe(false)
    expect(await answerGroupToursOnWhatsApp(fakeDb(chat(300), KEY), wa)).toBe(true)
  })
  it('sends nothing when they did not ask for one, and can answer when they do', async () => {
    const db = fakeDb(base(), KEY)
    h.ai.mockResolvedValueOnce({ text: JSON.stringify({ asks_group_day_tour: false, reply: '' }) })
    expect(await answerGroupToursOnWhatsApp(db, wa)).toBe(false)
    expect(h.send).not.toHaveBeenCalled()
    expect(await answerGroupToursOnWhatsApp(db, wa)).toBe(true)
  })
  it('gives the claim back when WhatsApp refuses the message', async () => {
    const db = fakeDb(base(), KEY)
    h.send.mockResolvedValueOnce({ success: false, error: 'no' })
    expect(await answerGroupToursOnWhatsApp(db, wa)).toBe(false)
    expect(db.tables.copilot_auto_replies).toHaveLength(0)
  })
  it('respects the AI ceiling', async () => {
    h.allowed.mockResolvedValue(false)
    expect(await answerGroupToursOnWhatsApp(fakeDb(base(), KEY), wa)).toBe(false)
    expect(h.ai).not.toHaveBeenCalled()
  })
})

describe('email', () => {
  const gmail = (headers: Array<{ name: string; value: string }> = []) => {
    const send = vi.fn().mockResolvedValue({ data: { id: 'g-out' } })
    return { send, client: { users: { messages: { send, get: vi.fn().mockResolvedValue({ data: { payload: { headers } } }) }, threads: { get: vi.fn().mockResolvedValue({ data: { messages: [] } }) } } } as never }
  }
  const mail = (over: object = {}) => ({
    ...base(),
    email_messages: [{ tenant_id: 't1', unified_conversation_id: 'e1', gmail_message_id: 'g1', gmail_thread_id: 'th1', direction: 'inbound', from_email: 'jane@x.com', subject: 'Group tour', body_text: 'Any group tours?', sent_at: ago(5), ...over }],
  })
  const o = { tenantId: 't1', conversationId: 'e1' }

  it('replies in the thread to the customer', async () => {
    const g = gmail(); const db = fakeDb(mail(), KEY)
    expect(await answerGroupToursByEmail(db, g.client, o)).toBe(true)
    const { raw, threadId } = g.send.mock.calls[0][0].requestBody
    expect(threadId).toBe('th1')
    const text = Buffer.from(raw, 'base64url').toString()
    expect(text).toContain('To: jane@x.com')
    expect(text).toContain('Subject: Re: Group tour')
    expect(db.tables.copilot_auto_replies[0].sent_message_id).toBe('g-out')
    expect(await answerGroupToursByEmail(db, g.client, o)).toBe(false)
  })
  it('leaves old mail, our own mail, robots and mailing lists', async () => {
    for (const over of [{ sent_at: ago(60 * 30) }, { direction: 'outbound' }, { from_email: 'no-reply@x.com' }]) {
      expect(await answerGroupToursByEmail(fakeDb(mail(over), KEY), gmail().client, o), JSON.stringify(over)).toBe(false)
    }
    for (const header of [{ name: 'List-Unsubscribe', value: '<x>' }, { name: 'Auto-Submitted', value: 'auto-replied' }]) {
      expect(await answerGroupToursByEmail(fakeDb(mail(), KEY), gmail([header]).client, o), header.name).toBe(false)
    }
    expect(h.ai).not.toHaveBeenCalled()
  })
  it('never tries twice when Gmail’s answer was lost', async () => {
    const g = gmail(); g.send.mockRejectedValueOnce(new Error('timeout'))
    const db = fakeDb(mail(), KEY)
    expect(await answerGroupToursByEmail(db, g.client, o)).toBe(false)
    expect(await answerGroupToursByEmail(db, g.client, o)).toBe(false)
    expect(g.send).toHaveBeenCalledTimes(1)
  })
})
