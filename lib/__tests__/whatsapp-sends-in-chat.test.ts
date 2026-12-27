import { clientRpc } from './_client-rpc'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// ============================================
// What the app sends a customer shows in their WhatsApp chat (2026-12-08)
// ============================================

type Row = Record<string, unknown>
let tables: Record<string, Row[]> = {}
let refuse: Record<string, { code: string; message: string }> = {}
let uploads: string[] = []

function db() {
  return {
    rpc: clientRpc({ clients: () => [] }),
    from(table: string) {
      const tests: Array<(r: Row) => boolean> = []
      let patch: Row | null = null
      let made: Row | null = null
      const run = () => {
        if (made) {
          if (refuse[table]) return { data: null, error: refuse[table] }
          ;(tables[table] ??= []).push(made)
          return { data: [made], error: null }
        }
        const rows = (tables[table] ?? []).filter(r => tests.every(t => t(r)))
        if (patch) rows.forEach(r => Object.assign(r, patch))
        return { data: rows, error: null }
      }
      const one = async () => { const r = run(); return { data: r.data?.[0] ?? null, error: r.error } }
      const q: Record<string, unknown> = {
        select: () => q, order: () => q, limit: () => q,
        eq: (c: string, v: unknown) => { tests.push(r => r[c] === v); return q },
        in: (c: string, v: unknown[]) => { tests.push(r => v.includes(r[c])); return q },
        update: (v: Row) => { patch = v; return q },
        insert: (v: Row) => { made = { id: `${table}-${(tables[table] ?? []).length + 1}`, ...v }; return q },
        maybeSingle: one, single: one,
        then: (ok: (v: unknown) => unknown) => ok(run()),
      }
      return q
    },
    storage: {
      from: () => ({ upload: async (p: string) => { uploads.push(p); return { error: null } } }),
      createBucket: async () => ({ error: null }),
    },
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) },
  }
}

vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => db(), createAuthenticatedClient: async () => db() }))
const provider = vi.fn()
vi.mock('@/lib/twilio-whatsapp', () => ({
  sendWhatsAppMessage: (m: unknown) => provider(m), sendWhatsAppTemplate: vi.fn(), formatWhatsAppNumber: (n: string) => n,
}))

import { sendWhatsAppMessage } from '@/lib/whatsapp'

const quote = { to: '+15550100', body: 'Your quote', tenantId: 't1', chat: 'save' as const }
const chat = () => tables.whatsapp_messages ?? []

beforeEach(() => {
  let n = 0
  provider.mockReset().mockImplementation(async () => ({ success: true, messageId: `SM${++n}` }))
  tables = {
    whatsapp_conversations: [
      { id: 'other', tenant_id: 't2', phone_number: '+15550100' },
      { id: 'own', tenant_id: 't1', phone_number: '+15550100' },
    ],
    clients: [{ id: 'c1', tenant_id: 't1', full_name: 'Sample Guest', phone: '+1 555 0199' }],
  }
  refuse = {}
  uploads = []
  vi.stubEnv('WHATSAPP_PROVIDER', '')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://files.example')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('a message sent to a customer', () => {
  it("is saved in this company's chat, with who sent it and the id its ticks come by", async () => {
    await sendWhatsAppMessage(quote)
    expect(chat()).toEqual([expect.objectContaining({
      tenant_id: 't1', conversation_id: 'own', message_sid: 'SM1', direction: 'outbound', message_body: 'Your quote', status: 'sent', sent_by: 'u1',
    })])
  })

  it('opens the chat under the client when there is none, however their number is typed', async () => {
    await sendWhatsAppMessage({ ...quote, to: '+1 555 0199' })
    const opened = tables.whatsapp_conversations[2]
    expect(opened).toMatchObject({ tenant_id: 't1', phone_number: '+15550199', client_id: 'c1', client_name: 'Sample Guest' })
    expect(chat()[0].conversation_id).toBe(opened.id)
  })

  it('a receipt that came before the row was saved is not lost', async () => {
    provider.mockImplementation(async () => {
      refuse.whatsapp_outbound = { code: '23505', message: 'already' }
      tables.whatsapp_outbound = [{ message_sid: 'SM1', status: 'delivered' }]
      return { success: true, messageId: 'SM1' }
    })
    await sendWhatsAppMessage(quote)
    expect(chat()[0].status).toBe('delivered')
  })

  it('keeps its own copy of the PDF, under its name', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('pdf', { headers: { 'content-type': 'application/pdf' } })))
    await sendWhatsAppMessage({ ...quote, mediaUrl: 'https://files.example/storage/t1/quotes/quote-1.pdf?token=x' })
    expect(uploads).toHaveLength(1)
    expect(chat()[0]).toMatchObject({ media_type: 'application/pdf', media_filename: 'quote-1.pdf', media_storage_path: uploads[0] })
    expect(uploads[0]).toMatch(/^outbound\/t1\//)
  })

  it('never fetches a file from anywhere but our own storage', async () => {
    const fetched = vi.fn()
    vi.stubGlobal('fetch', fetched)
    await sendWhatsAppMessage({ ...quote, mediaUrl: 'https://elsewhere.example/a.pdf' })
    expect(fetched).not.toHaveBeenCalled()
    expect(chat()).toHaveLength(1)
  })

  it('sent in parts, is one entry with the whole text', async () => {
    const body = Array.from({ length: 60 }, (_, i) => `Line ${i} of a long itinerary for the family.`).join('\n\n')
    await sendWhatsAppMessage({ ...quote, body })
    expect(provider.mock.calls.length).toBeGreaterThan(1)
    expect(chat()).toEqual([expect.objectContaining({ message_sid: 'SM1', message_body: body })])
  })

  it('stays sent when the chat cannot be saved, and is not saved when it was not sent', async () => {
    refuse.whatsapp_messages = { code: '500', message: 'down' }
    expect(await sendWhatsAppMessage(quote)).toMatchObject({ success: true, messageId: 'SM1' })
    refuse = {}
    provider.mockResolvedValue({ success: false, error: 'refused' })
    expect((await sendWhatsAppMessage(quote)).success).toBe(false)
    expect(chat()).toEqual([])
  })
})

it('the inbox, which saves its own, and sends to suppliers add nothing', async () => {
  await sendWhatsAppMessage({ ...quote, chat: 'caller' })
  await sendWhatsAppMessage({ ...quote, chat: 'none' })
  expect(chat()).toEqual([])
})

describe('every sender', () => {
  const files = execFileSync('git', ['grep', '-l', "from '@/lib/whatsapp'", '--', 'app', 'lib'], { encoding: 'utf8' })
    .trim().split('\n').filter(f => !f.includes('__tests__')).map(f => ({ f, src: readFileSync(f, 'utf8') }))
    .filter(x => x.src.includes('sendWhatsAppMessage({'))

  it('that saves its own chat row says so, and no other does: never twice, never missing', () => {
    expect(files.length).toBeGreaterThan(15)
    for (const { f, src } of files) {
      const own = /from\('whatsapp_messages'\)\s*\.insert/.test(src)
      expect({ f, caller: src.includes("chat: 'caller'") }).toEqual({ f, caller: own })
    }
  })

  it('that is not for a customer is one of these', () => {
    expect(files.filter(x => /chat: 'none',/.test(x.src)).map(x => x.f).sort()).toEqual([
      'app/api/whatsapp/notify-guide/route.ts', 'app/api/whatsapp/notify-resource/route.ts',
      'app/api/whatsapp/test/route.ts',
    ])
  })
})
