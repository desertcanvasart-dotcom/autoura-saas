import { vi, describe, it, expect, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { clientRpc } from './_client-rpc'

// ============================================
// A supplier who writes to the company's WhatsApp (CRM plan, phase 6, first step)
// ============================================
// Their chat opens under the supplier's name: no client, no trip request, no
// AI draft. Somebody who is already a client stays one.

type Row = Record<string, unknown>
let suppliers: Row[] = []
let clients: Row[] = []
let conversation: Row | null = null
let supplierError: { message: string } | null = null
const writes: Array<{ table: string; op: string; row: Row }> = []
const calls: Array<{ name: string; args: Row }> = []
const drafts = vi.fn(async () => {})
const bells: Row[] = []

function adminDb() {
  const from = (table: string) => {
    const c: Record<string, unknown> = {}
    const self = () => c
    const write = (op: string) => (row: Row) => { writes.push({ table, op, row }); return c }
    const one = () => table === 'whatsapp_conversations' ? conversation
      // The company with the number written to (lib/whatsapp-tenant).
      : table === 'tenants' ? { id: 't1' }
      : table === 'tenant_features' ? { copilot_pregenerate_enabled: true } : null
    Object.assign(c, {
      select: self, eq: self, in: self, is: self, order: self, limit: self, contains: self, or: self,
      insert: write('insert'), update: write('update'),
      maybeSingle: async () => ({ data: one(), error: null }),
      single: async () => ({ data: table === 'tenant_features' ? one() : { id: 'new', tenant_id: 't1' }, error: null }),
      then: (res: (v: unknown) => unknown) => Promise.resolve(
        table === 'suppliers' ? { data: suppliers, error: supplierError }
          : table === 'tenants' ? { data: [{ id: 't1', operating_country: 'Egypt' }, { id: 't2', operating_country: 'Egypt' }], error: null }
            : { data: table === 'whatsapp_conversations' && conversation ? [conversation] : [], error: null }).then(res),
    })
    return c
  }
  return { from, rpc: clientRpc({ clients: () => clients, insert: row => ({ id: 'c-new', ...row }), calls }) }
}
vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => adminDb() }))
const later: Promise<unknown>[] = []
vi.mock('next/server', async (orig) => ({
  ...(await orig<typeof import('next/server')>()),
  after: (fn: () => unknown) => { later.push(Promise.resolve().then(fn)) },
}))
vi.mock('@/lib/ai-guard', () => ({ inboundAiAllowed: async () => true }))
vi.mock('twilio', () => ({ default: { validateRequest: () => true } }))
vi.mock('@/lib/notifications', () => ({ notifyTeam: async (n: Row) => { bells.push(n) }, bellSnippet: (s: string) => s }))
vi.mock('@/lib/copilot-suggest', () => ({ generateDraftReplies: () => drafts() }))
vi.mock('@/lib/whatsapp', () => ({ sendWhatsAppMessage: async () => ({ success: true }) }))

import { POST } from '@/app/api/whatsapp/webhook/route'

const write = async () => {
  const res = await POST(new NextRequest('http://x/api/whatsapp/webhook', {
    method: 'POST',
    headers: { 'x-twilio-signature': 'sig', 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ From: 'whatsapp:+201001234567', To: 'whatsapp:+201551772258', Body: 'OK', MessageSid: 'SM1', ProfileName: 'Abu Ali' }).toString(),
  }))
  // Work after the response can add more of it.
  for (let i = 0; i < later.length; i++) await later[i]
  return res.status
}
const madeClient = () => calls.some(c => c.name === 'find_or_create_client')
const opened = () => writes.find(w => w.table === 'whatsapp_conversations' && w.op === 'insert')?.row
const stored = () => writes.some(w => w.table === 'whatsapp_messages' && w.op === 'insert')

beforeEach(() => {
  process.env.TWILIO_AUTH_TOKEN = 'token'
  // As the office wrote it: a local number, read with the company's country.
  suppliers = [{ id: 's1', tenant_id: 't1', name: 'Ali Cars', phone: '0100 123 4567', is_active: true }]
  clients = []
  conversation = null
  supplierError = null
  for (const list of [writes, calls, bells, later]) list.length = 0
  drafts.mockClear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

describe('a WhatsApp message from a supplier', () => {
  it('opens a chat under the supplier\'s name, with no client and no AI draft', async () => {
    expect(await write()).toBe(200)
    expect(opened()).toMatchObject({ tenant_id: 't1', client_id: null, client_name: 'Ali Cars' })
    expect(stored()).toBe(true)
    expect(madeClient()).toBe(false)
    expect(drafts).not.toHaveBeenCalled()
    expect(bells[0].title).toBe('New WhatsApp message from supplier Ali Cars')
  })
  it('names a chat that was already open, and still makes no client', async () => {
    conversation = { id: 'conv1', tenant_id: 't1', client_id: null }
    expect(await write()).toBe(200)
    expect(writes).toContainEqual({ table: 'whatsapp_conversations', op: 'update', row: expect.objectContaining({ client_name: 'Ali Cars' }) })
    expect(madeClient()).toBe(false)
  })
  it('anyone else is filed as a client and gets a draft, as before', async () => {
    suppliers = []
    expect(await write()).toBe(200)
    expect(madeClient()).toBe(true)
    expect(opened()).toMatchObject({ client_id: 'c-new' })
    expect(drafts).toHaveBeenCalledOnce()
  })
  it('another company\'s supplier is not ours', async () => {
    suppliers[0].tenant_id = 't2'
    await write()
    expect(madeClient()).toBe(true)
  })
  it('a client who is a supplier too stays a client', async () => {
    clients = [{ id: 'c9', tenant_id: 't1', full_name: 'Ali Hassan', phone: '+201001234567' }]
    await write()
    expect(opened()).toMatchObject({ client_id: 'c9', client_name: 'Ali Hassan' })
    expect(drafts).toHaveBeenCalledOnce()
  })
  it('not known because the look-up failed: asked for again, nobody filed by mistake', async () => {
    supplierError = { message: 'timeout' }
    expect(await write()).toBe(500)
    expect(madeClient()).toBe(false)
  })
})
