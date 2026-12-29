import { clientRpc } from './_client-rpc'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { NextRequest } from 'next/server'

// ============================================
// Incoming WhatsApp is stored (2026-10-11). The webhook ran on the anonymous
// browser client; the WhatsApp tables only show a signed-in user's own
// company's rows, so every lookup was empty, every insert refused — and the
// webhook still answered 200, so the provider never re-sent. Messages were
// lost without a trace.
// ============================================

type Row = Record<string, unknown>
let conversation: Row | null = null
let insertError: { code?: string; message: string } | null = null
let lookupError: { message: string } | null = null
const inserts: Array<{ table: string; row: Row }> = []
const sends: unknown[] = []

function adminDb() {
  const chain = (table: string) => {
    let op = 'select'
    const c: Record<string, unknown> = {}
    const self = () => c
    Object.assign(c, {
      select: self, eq: self, in: self, is: self, not: self, gte: self, order: self, limit: self,
      update: () => { op = 'update'; return c },
      insert: (row: Row) => { op = 'insert'; inserts.push({ table, row }); return c },
      maybeSingle: async () => {
        if (table === 'whatsapp_conversations') return { data: conversation, error: lookupError }
        return { data: null, error: null }
      },
      single: async () => ({ data: { id: 'new' }, error: null }),
      then: (res: (v: unknown) => unknown) => {
        const v = op === 'insert' && table === 'whatsapp_messages'
          ? { error: insertError }
          // Our delivered sends to this phone: the shared number's proof (migration 567).
          : op === 'select' && table === 'whatsapp_outbound'
          ? { data: conversation ? [conversation] : [], error: lookupError }
          : table === 'clients' ? { data: [], error: null } : { data: null, error: null }
        return Promise.resolve(v).then(res)
      },
    })
    return c
  }
  return { from: chain, rpc: clientRpc({ clients: () => [], insert: () => ({ id: 'new' }) }) }
}

vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => adminDb() }))
// What follows a message runs after the response (next/server after()); here it runs at
// once and the test waits for it.
const afterWork: Promise<unknown>[] = []
vi.mock('next/server', async (orig) => ({
  ...(await orig<typeof import('next/server')>()),
  after: (fn: () => unknown) => { afterWork.push(Promise.resolve().then(fn)) },
}))
vi.mock('@/lib/ai-guard', () => ({ inboundAiAllowed: async () => true }))
vi.mock('twilio', () => ({ default: { validateRequest: () => true } }))
vi.mock('@/lib/notifications', () => ({ notifyTeam: async () => {}, bellSnippet: (s: string) => s }))
// A held message emails the super admins: never for real from a test, even
// on a machine whose settings hold a working email key.
const alerts = vi.hoisted(() => [] as string[])
vi.mock('@/lib/email', async orig => ({ ...(await orig<object>()), sendSystemEmail: async (m: { subject: string }) => { alerts.push(m.subject); return { sent: true } } }))
vi.mock('@/lib/copilot-suggest', () => ({ generateDraftReplies: async () => {} }))
vi.mock('@/lib/whatsapp', () => ({
  sendWhatsAppMessage: async (m: unknown) => { sends.push(m); return { success: true, messageId: 'SMout' } },
}))

import { POST } from '@/app/api/whatsapp/webhook/route'

const inbound = () => new NextRequest('http://x/api/whatsapp/webhook', {
  method: 'POST',
  headers: { 'x-twilio-signature': 'sig', 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ From: 'whatsapp:+201234567890', To: 'whatsapp:+14155238886', Body: 'Is my pickup at 8?', MessageSid: 'SM1' }).toString(),
})

beforeEach(() => {
  process.env.TWILIO_AUTH_TOKEN = 'token'
  conversation = { id: 'conv1', tenant_id: 't1', client_id: 'c1' }
  insertError = null
  lookupError = null
  inserts.length = 0
  sends.length = 0
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('an incoming WhatsApp message', () => {
  it('is stored under the company proven for this phone, and nothing answers it by itself', async () => {
    const res = await POST(inbound())
    expect(res.status).toBe(200)
    await Promise.all(afterWork)
    expect(inserts.find(i => i.table === 'whatsapp_messages' && i.row.direction === 'inbound')?.row)
      .toMatchObject({ tenant_id: 't1', conversation_id: 'conv1', message_sid: 'SM1', message_body: 'Is my pickup at 8?', business_number: '+14155238886' })
    expect(sends).toEqual([])
  })

  it('that could not be stored is asked for again (500), not acknowledged and lost', async () => {
    insertError = { code: '08006', message: 'connection failure' }
    expect((await POST(inbound())).status).toBe(500)
    expect(sends).toEqual([])
    insertError = null
    lookupError = { message: 'timeout' }
    expect((await POST(inbound())).status).toBe(500)
  })

  it('re-delivered after it was stored is acknowledged', async () => {
    insertError = { code: '23505', message: 'duplicate key' }
    expect((await POST(inbound())).status).toBe(200)
    expect(sends).toEqual([])
  })

  it('from a number no company knows is acknowledged and held for a super admin — in no company’s inbox', async () => {
    conversation = null
    expect((await POST(inbound())).status).toBe(200)
    expect(inserts.map(i => i.table)).toEqual(['whatsapp_held_messages'])
    expect(inserts[0].row).toMatchObject({ message_sid: 'SM1', reason: 'no_company' })
    expect(sends).toEqual([])
  })

  it('is never read or written through the browser client', () => {
    const src = readFileSync(path.join(process.cwd(), 'app/api/whatsapp/webhook/route.ts'), 'utf8')
    expect(src).not.toContain("from '@/app/supabase'")
    expect(src).toContain('const supabase = createAdminClient()')
  })
})
