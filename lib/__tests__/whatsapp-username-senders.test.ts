import { vi, describe, it, expect, beforeEach } from 'vitest'
import { createHmac } from 'node:crypto'
import { NextRequest } from 'next/server'
import { clientRpc } from './_client-rpc'

// ============================================
// Somebody with a WhatsApp username writes, and WhatsApp keeps their number back
// ============================================
// Meta sends an ID in place of the number. Such a message was skipped without a
// word (found live 2026-12-27); it is a chat like any other now.

type Row = Record<string, unknown>
const WHO = 'EG.13491208655302741918'
let known: string | null = null
let conversation: Row | null = null
let senderError: { message: string } | null = null
const writes: Array<{ table: string; op: string; row: Row }> = []
const calls: Array<{ name: string; args: Row }> = []
const bells: Row[] = []

function adminDb() {
  const from = (table: string) => {
    const c: Record<string, unknown> = {}
    const self = () => c
    const write = (op: string) => (row: Row) => { writes.push({ table, op, row }); return c }
    Object.assign(c, {
      select: self, eq: self, in: self, is: self, order: self, limit: self, contains: self, or: self,
      insert: write('insert'), update: write('update'),
      maybeSingle: async () => ({ data: table === 'whatsapp_conversations' ? conversation : table === 'tenants' ? { id: 't1' } : null, error: null }),
      single: async () => ({ data: { id: 'new', tenant_id: 't1' }, error: null }),
      then: (res: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(res),
    })
    return c
  }
  const rest = clientRpc({ clients: () => [], insert: row => ({ id: 'c-new', ...row }), calls })
  return {
    from,
    rpc: async (name: string, args: Row) => {
      if (name !== 'whatsapp_sender') return rest(name, args)
      calls.push({ name, args })
      return { data: senderError ? null : args.p_phone ?? known ?? args.p_user_id, error: senderError }
    },
  }
}
vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => adminDb() }))
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: () => {} }))
vi.mock('@/lib/ai-guard', () => ({ inboundAiAllowed: async () => true }))
vi.mock('@/lib/notifications', () => ({ notifyTeam: async (n: Row) => { bells.push(n) }, bellSnippet: (s: string) => s }))
vi.mock('@/lib/copilot-suggest', () => ({ generateDraftReplies: async () => {} }))
vi.mock('@/lib/whatsapp-connection', async (orig) => ({
  ...(await orig<typeof import('@/lib/whatsapp-connection')>()),
  connectionForNumber: async () => null, connectionForTenant: async () => null, numberIsConnecting: async () => false,
}))

import { POST } from '@/app/api/whatsapp/webhook/route'
import { parseMetaWebhook, sendViaMeta } from '@/lib/whatsapp-cloud-api'
import { formatWhatsAppNumber } from '@/lib/twilio-whatsapp'
import { chatPhone, chatPhoneText, conversationPhoneKeys, toConversationPhone } from '@/lib/whatsapp-phone'
import { checkBlockNumber, findBlocked } from '@/lib/whatsapp-blocked'

const payload = (message: Row, contact: Row = { user_id: WHO, profile: { name: 'Sara', username: 'sara.travels' } }) => ({
  entry: [{ id: '1', changes: [{ field: 'messages', value: {
    metadata: { display_phone_number: '201551770918' }, contacts: [contact],
    messages: [{ id: 'wamid.1', timestamp: '1', type: 'text', text: { body: 'Hello' }, ...message }],
  } }] }],
})
const deliver = async (body: unknown) => {
  const raw = JSON.stringify(body)
  return (await POST(new NextRequest('http://x/api/whatsapp/webhook', {
    method: 'POST', body: raw,
    headers: { 'content-type': 'application/json', 'x-hub-signature-256': `sha256=${createHmac('sha256', 'secret').update(raw).digest('hex')}` },
  }))).status
}
const insertInto = (table: string) => writes.find(w => w.table === table && w.op === 'insert')?.row
const newClient = () => calls.find(c => c.name === 'find_or_create_client')?.args

beforeEach(() => {
  process.env.WHATSAPP_PROVIDER = 'meta'
  process.env.META_WHATSAPP_APP_SECRET = 'secret'
  known = null; conversation = null; senderError = null
  for (const list of [writes, calls, bells]) list.length = 0
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

describe('a message that comes without a phone number', () => {
  it('is kept: a chat, a client without a number, and the bell', async () => {
    expect(await deliver(payload({ from_user_id: WHO }))).toBe(200)
    expect(insertInto('whatsapp_conversations')).toMatchObject({ phone_number: WHO, wa_user_id: WHO, wa_username: 'sara.travels', client_name: 'Sara' })
    expect(insertInto('whatsapp_messages')).toMatchObject({ message_sid: 'wamid.1', message_body: 'Hello', direction: 'inbound' })
    expect(newClient()).toMatchObject({ p_new: { full_name: 'Sara', phone: null } })
    expect(newClient()?.p_phone || null).toBeNull()
    expect(bells[0].title).toBe('New WhatsApp message from Sara')
  })
  it('goes to the number this company knows for them', async () => {
    known = '+201001112223'
    await deliver(payload({ from_user_id: WHO }))
    expect(insertInto('whatsapp_conversations')).toMatchObject({ phone_number: '+201001112223', wa_user_id: WHO })
  })
  it('is asked for again when who it is could not be checked', async () => {
    senderError = { message: 'timeout' }
    expect(await deliver(payload({ from_user_id: WHO }))).toBe(500)
    expect(insertInto('whatsapp_messages')).toBeUndefined()
  })
  it('without a name or a username still has something to be called by', async () => {
    await deliver(payload({ from_user_id: WHO }, { user_id: WHO }))
    expect(newClient()).toMatchObject({ p_new: { full_name: 'WhatsApp contact' } })
    expect(JSON.stringify(bells)).not.toContain(WHO)
  })
})

describe('a message with a number', () => {
  it('is filed under it as before, and the ID is remembered', async () => {
    await deliver(payload({ from: '201001112223', from_user_id: WHO }))
    expect(calls).toContainEqual({ name: 'whatsapp_sender', args: { p_tenant_id: 't1', p_user_id: WHO, p_phone: '+201001112223' } })
    expect(newClient()).toMatchObject({ p_phone: '+201001112223' })
  })
  it('from an older delivery without an ID works too', async () => {
    await deliver(payload({ from: '201001112223' }, { profile: { name: 'Sara' } }))
    expect(calls.some(c => c.name === 'whatsapp_sender')).toBe(false)
    expect(insertInto('whatsapp_messages')).toBeDefined()
  })
})

describe('reading and sending', () => {
  it('a message with neither is not kept, and says so in the log', () => {
    expect(parseMetaWebhook(payload({}, {})).messages).toEqual([])
    expect(console.error).toHaveBeenCalledOnce()
  })
  it('Meta is given the ID as the recipient, and a number as before', async () => {
    process.env.META_WHATSAPP_ACCESS_TOKEN = 'x'
    process.env.META_WHATSAPP_PHONE_NUMBER_ID = '1'
    const sent: Row[] = []
    vi.stubGlobal('fetch', async (_: string, o: { body: string }) => { sent.push(JSON.parse(o.body)); return Response.json({ messages: [{ id: 'wamid.out' }] }) })
    expect((await sendViaMeta({ to: WHO, body: 'Hi', tenantId: null })).success).toBe(true)
    await sendViaMeta({ to: '+201001112223', body: 'Hi', tenantId: null })
    vi.unstubAllGlobals()
    expect(sent[0]).toMatchObject({ recipient: WHO })
    expect(sent[0]).not.toHaveProperty('to')
    expect(sent[1]).toMatchObject({ to: '201001112223' })
  })
  it('Twilio is never given its digits: they are not a number', () => {
    expect(() => formatWhatsAppNumber(WHO)).toThrow(/not shared a phone number/)
  })
  it('the ID is one spelling everywhere, and never shown as a phone number', () => {
    expect(toConversationPhone(WHO)).toBe(WHO)
    expect(conversationPhoneKeys(WHO)).toEqual([WHO])
    expect(chatPhone(WHO)).toBeNull()
    expect(chatPhoneText(WHO)).toBe('No phone number shared')
    expect(chatPhone('+201001112223')).toBe('+201001112223')
  })
  it('can be blocked', () => {
    expect(checkBlockNumber(WHO)).toEqual({ ok: true, number: WHO })
    expect(findBlocked([{ phone_number: WHO }], WHO)).not.toBeNull()
  })
})
