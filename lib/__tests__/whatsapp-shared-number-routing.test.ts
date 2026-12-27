import { clientRpc } from './_client-rpc'
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { NextRequest } from 'next/server'

// ============================================
// The shared WhatsApp number never guesses the company (migration 549).
//
// A message to the shared number went to whichever company had most recently
// spoken to that phone (conversational CRM audit, X1). Now:
//   - a company's own number: that company;
//   - the shared number: filed only when exactly ONE company has ever had a
//     conversation with the phone;
//   - two or more, or none: held for a super admin. Never dropped, never
//     guessed;
//   - no new company is switched on for the shared number.
// ============================================

type Row = Record<string, unknown>

const SHARED = '+14155238886'
const OWN = '+81312345678'
const PHONE = '+201001234567'

// ---- a small in-memory database, enough for the webhook and the assignment ----
let tables: Record<string, Row[]>
let failInsert: { table: string; error: { code?: string; message: string } } | null
let seq = 0

function db() {
  const from = (table: string) => {
    const filters: Array<(r: Row) => boolean> = []
    let op: 'select' | 'insert' | 'update' = 'select'
    let payload: Row = {}
    let limit = Infinity
    const rows = () => (tables[table] ??= [])
    const run = () => {
      if (op === 'insert') {
        if (failInsert && failInsert.table === table) return { data: null, error: failInsert.error }
        const unique = table === 'whatsapp_held_messages' || table === 'whatsapp_messages'
        if (unique && rows().some(r => r.message_sid === payload.message_sid)) {
          return { data: null, error: { code: '23505', message: 'duplicate key' } }
        }
        const row = { id: `${table}-${++seq}`, ...payload }
        rows().push(row)
        return { data: [row], error: null }
      }
      const hit = rows().filter(r => filters.every(f => f(r)))
      if (op === 'update') {
        hit.forEach(r => Object.assign(r, payload))
        return { data: hit, error: null }
      }
      return { data: hit.slice(0, limit), error: null }
    }
    const c: Record<string, unknown> = {}
    Object.assign(c, {
      select: () => c,
      eq: (col: string, v: unknown) => { filters.push(r => r[col] === v); return c },
      in: (col: string, vs: unknown[]) => { filters.push(r => vs.includes(r[col])); return c },
      // The supplier look-up by the number's last digits.
      contains: (col: string, vs: unknown[]) => { filters.push(r => Array.isArray(r[col]) && vs.every(v => (r[col] as unknown[]).includes(v))); return c },
      is: (col: string, v: unknown) => { filters.push(r => (r[col] ?? null) === v); return c },
      not: () => c,
      order: () => c,
      limit: (n: number) => { limit = n; return c },
      insert: (row: Row) => { op = 'insert'; payload = row; return c },
      update: (row: Row) => { op = 'update'; payload = row; return c },
      maybeSingle: async () => { const r = run(); return { data: (r.data ?? [])[0] ?? null, error: r.error } },
      single: async () => { const r = run(); return { data: (r.data ?? [])[0] ?? null, error: r.error } },
      then: (res: (v: unknown) => unknown) => Promise.resolve(run()).then(res),
    })
    return c
  }
  const rpc = clientRpc({ clients: () => tables.clients, insert: r => { const row = { id: `clients-${++seq}`, ...r }; tables.clients.push(row); return row } })
  return { from, rpc }
}

const bells: Row[] = []
vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => db() }))
vi.mock('next/server', async (orig) => ({
  ...(await orig<typeof import('next/server')>()),
  after: () => {},
}))
vi.mock('twilio', () => ({ default: { validateRequest: () => true } }))
vi.mock('@/lib/notifications', () => ({
  notifyTeam: async (n: Row) => { bells.push(n) },
  bellSnippet: (s: string) => s,
}))
vi.mock('@/lib/copilot-suggest', () => ({ generateDraftReplies: async () => {} }))
vi.mock('@/lib/whatsapp', () => ({ sendWhatsAppMessage: async () => ({ success: true }) }))
vi.mock('@/lib/publish/enquiries', () => ({ matchWaRef: async () => {} }))

import { POST } from '@/app/api/whatsapp/webhook/route'
import { routeOnSharedNumber, assignHeldMessage } from '@/lib/whatsapp-shared-routing'
import { whatsAppSenderDecision, whatsAppSenderFor, noSenderMessage } from '@/lib/whatsapp-tenant'

const inbound = (to: string, sid = 'SM1', text = 'Hello there') => new NextRequest('http://x/api/whatsapp/webhook', {
  method: 'POST',
  headers: { 'x-twilio-signature': 'sig', 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ From: `whatsapp:${PHONE}`, To: `whatsapp:${to}`, Body: text, MessageSid: sid, ProfileName: 'Test Sender' }).toString(),
})

const env = { ...process.env }
beforeEach(() => {
  seq = 0
  failInsert = null
  bells.length = 0
  tables = {
    tenants: [
      { id: 'own-co', whatsapp_number: OWN, whatsapp_shared_number: false },
      { id: 'co-a', whatsapp_number: null, whatsapp_shared_number: true },
      { id: 'co-b', whatsapp_number: null, whatsapp_shared_number: true },
      { id: 'new-co', whatsapp_number: null, whatsapp_shared_number: false },
    ],
    whatsapp_conversations: [],
    whatsapp_messages: [],
    whatsapp_held_messages: [],
    clients: [],
  }
  process.env.TWILIO_WHATSAPP_FROM = `whatsapp:${SHARED}`
  process.env.TWILIO_AUTH_TOKEN = 'test'
  delete process.env.WHATSAPP_AI_ENABLED
  delete process.env.META_WHATSAPP_NUMBERS
  delete process.env.WHATSAPP_PROVIDER
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { process.env = { ...env }; vi.restoreAllMocks() })

const conv = (tenant: string, updated: string) =>
  ({ id: `conv-${tenant}`, tenant_id: tenant, phone_number: PHONE, client_id: null, updated_at: updated })

describe('the rule', () => {
  it('one company → file there; none or several → hold', () => {
    expect(routeOnSharedNumber(['a'])).toEqual({ action: 'file', tenantId: 'a' })
    expect(routeOnSharedNumber(['a', 'a'])).toEqual({ action: 'file', tenantId: 'a' })
    expect(routeOnSharedNumber([])).toEqual({ action: 'hold', reason: 'no_company', candidates: [] })
    expect(routeOnSharedNumber(['b', 'a', 'b'])).toEqual({ action: 'hold', reason: 'several_companies', candidates: ['a', 'b'] })
    expect(routeOnSharedNumber([null, undefined, ''])).toMatchObject({ action: 'hold', reason: 'no_company' })
  })
})

describe('a message arriving', () => {
  it('to a company’s own number is that company’s, even from a phone another company knows', async () => {
    tables.whatsapp_conversations.push(conv('co-a', '2026-12-20'))
    const res = await POST(inbound(OWN))
    expect(res.status).toBe(200)
    expect(tables.whatsapp_messages).toHaveLength(1)
    expect(tables.whatsapp_messages[0].tenant_id).toBe('own-co')
    expect(tables.whatsapp_held_messages).toHaveLength(0)
  })

  it('to the shared number, from a phone exactly one company has spoken to, is filed there', async () => {
    tables.whatsapp_conversations.push(conv('co-a', '2026-12-20'))
    const res = await POST(inbound(SHARED))
    expect(res.status).toBe(200)
    expect(tables.whatsapp_messages).toHaveLength(1)
    expect(tables.whatsapp_messages[0]).toMatchObject({ tenant_id: 'co-a', conversation_id: 'conv-co-a' })
    expect(tables.whatsapp_held_messages).toHaveLength(0)
  })

  it('to the shared number, from a phone TWO companies have spoken to, is held — not given to the latest', async () => {
    tables.whatsapp_conversations.push(conv('co-a', '2026-12-01'), conv('co-b', '2026-12-25'))
    const res = await POST(inbound(SHARED))
    expect(res.status).toBe(200)
    // Before the fix this message was stored under co-b, the most recent.
    expect(tables.whatsapp_messages).toHaveLength(0)
    expect(bells).toHaveLength(0)
    expect(tables.whatsapp_held_messages).toHaveLength(1)
    expect(tables.whatsapp_held_messages[0]).toMatchObject({
      message_sid: 'SM1', from_number: PHONE, reason: 'several_companies', candidate_tenant_ids: ['co-a', 'co-b'],
    })
  })

  it('to the shared number, from a phone nobody has spoken to, is held — not dropped', async () => {
    const res = await POST(inbound(SHARED))
    expect(res.status).toBe(200)
    expect(tables.whatsapp_messages).toHaveLength(0)
    expect(tables.whatsapp_held_messages).toHaveLength(1)
    expect(tables.whatsapp_held_messages[0]).toMatchObject({ reason: 'no_company', candidate_tenant_ids: [], message_body: 'Hello there' })
  })

  it('a client record alone does not file it: only a conversation counts', async () => {
    tables.clients.push({ id: 'cl-1', tenant_id: 'co-a', phone: PHONE, full_name: 'Known Client' })
    await POST(inbound(SHARED))
    expect(tables.whatsapp_messages).toHaveLength(0)
    expect(tables.whatsapp_held_messages).toHaveLength(1)
  })

  it('delivered twice, it is held once', async () => {
    await POST(inbound(SHARED))
    const res = await POST(inbound(SHARED))
    expect(res.status).toBe(200)
    expect(tables.whatsapp_held_messages).toHaveLength(1)
  })

  it('when it cannot be held, the provider is asked to deliver it again', async () => {
    failInsert = { table: 'whatsapp_held_messages', error: { message: 'database unreachable' } }
    const res = await POST(inbound(SHARED))
    expect(res.status).toBe(500)
  })
})

describe('a super admin assigns a held message', () => {
  const actor = { id: 'admin-1', email: 'admin@example.test' }
  const hold = async (sid = 'SM1') => { await POST(inbound(SHARED, sid)); return tables.whatsapp_held_messages.at(-1)!.id as string }

  it('it is filed in the chosen company, with who did it and when', async () => {
    const heldId = await hold()
    const result = await assignHeldMessage(db(), { heldId, tenantId: 'co-a', actor })
    expect(result).toMatchObject({ ok: true, tenantId: 'co-a' })
    expect(tables.whatsapp_messages).toHaveLength(1)
    expect(tables.whatsapp_messages[0]).toMatchObject({ tenant_id: 'co-a', message_sid: 'SM1', direction: 'inbound', message_body: 'Hello there' })
    expect(tables.whatsapp_conversations).toHaveLength(1)
    expect(tables.whatsapp_conversations[0]).toMatchObject({ tenant_id: 'co-a', phone_number: PHONE })
    expect(tables.clients[0]).toMatchObject({ tenant_id: 'co-a', phone: PHONE, client_source: 'whatsapp' })
    const held = tables.whatsapp_held_messages[0]
    expect(held).toMatchObject({ assigned_tenant_id: 'co-a', assigned_by: 'admin-1', assigned_by_email: 'admin@example.test' })
    expect(held.assigned_at).toBeTruthy()
    expect(held.assigned_conversation_id).toBe(tables.whatsapp_conversations[0].id)
    expect(bells).toHaveLength(1)
    expect(bells[0].tenant_id).toBe('co-a')
  })

  it('nothing reaches the other company', async () => {
    tables.whatsapp_conversations.push(conv('co-a', '2026-12-01'), conv('co-b', '2026-12-25'))
    const heldId = await hold()
    await assignHeldMessage(db(), { heldId, tenantId: 'co-a', actor })
    expect(tables.whatsapp_messages.every(m => m.tenant_id === 'co-a')).toBe(true)
    expect(tables.whatsapp_messages[0].conversation_id).toBe('conv-co-a')
    expect(bells.every(b => b.tenant_id === 'co-a')).toBe(true)
  })

  it('it can be assigned once only', async () => {
    const heldId = await hold()
    await assignHeldMessage(db(), { heldId, tenantId: 'co-a', actor })
    const again = await assignHeldMessage(db(), { heldId, tenantId: 'co-b', actor })
    expect(again).toMatchObject({ ok: false, status: 409 })
    expect(tables.whatsapp_messages).toHaveLength(1)
    expect(tables.whatsapp_held_messages[0].assigned_tenant_id).toBe('co-a')
  })

  it('an unknown message or company is refused', async () => {
    const heldId = await hold()
    expect(await assignHeldMessage(db(), { heldId: 'missing', tenantId: 'co-a', actor })).toMatchObject({ ok: false, status: 404 })
    expect(await assignHeldMessage(db(), { heldId, tenantId: 'nobody', actor })).toMatchObject({ ok: false, status: 404 })
    expect(tables.whatsapp_held_messages[0].assigned_at ?? null).toBeNull()
  })

  it('a company that blocked the number does not get it', async () => {
    const heldId = await hold()
    tables.whatsapp_blocked_numbers = [{ id: 'b1', tenant_id: 'co-a', phone_number: PHONE, blocked_message_count: 0 }]
    expect(await assignHeldMessage(db(), { heldId, tenantId: 'co-a', actor })).toMatchObject({ ok: false, status: 409 })
    expect(tables.whatsapp_messages).toHaveLength(0)
  })

  it('if filing fails, the message goes back to waiting', async () => {
    const heldId = await hold()
    failInsert = { table: 'whatsapp_messages', error: { message: 'database unreachable' } }
    await expect(assignHeldMessage(db(), { heldId, tenantId: 'co-a', actor })).rejects.toThrow('database unreachable')
    expect(tables.whatsapp_held_messages[0].assigned_at ?? null).toBeNull()
    expect(tables.whatsapp_held_messages[0].assigned_tenant_id ?? null).toBeNull()
  })

  it('after a no-company message is assigned, the next one from that phone files itself', async () => {
    const heldId = await hold('SM1')
    await assignHeldMessage(db(), { heldId, tenantId: 'co-a', actor })
    await POST(inbound(SHARED, 'SM2', 'Second message'))
    expect(tables.whatsapp_held_messages).toHaveLength(1)
    expect(tables.whatsapp_messages.map(m => m.tenant_id)).toEqual(['co-a', 'co-a'])
  })
})

describe('no new company is switched on for the shared number', () => {
  it('own number → own; already on the shared number → shared; a new company → no number', async () => {
    expect(await whatsAppSenderDecision(db() as never, 'own-co')).toEqual({ from: `whatsapp:${OWN}`, own: true })
    expect(await whatsAppSenderDecision(db() as never, 'co-a')).toEqual({ from: `whatsapp:${SHARED}`, own: false })
    expect(await whatsAppSenderDecision(db() as never, 'new-co')).toEqual({ from: null, reason: 'no_number' })
    expect(await whatsAppSenderFor(db() as never, 'new-co')).toBeNull()
    expect(noSenderMessage('no_number')).toContain('no WhatsApp number yet')
  })

  it('a platform send with no company behind it still uses the shared number', async () => {
    expect(await whatsAppSenderFor(null, null)).toBe(`whatsapp:${SHARED}`)
  })

  it('a failed lookup sends nothing — it no longer falls back to the shared number', async () => {
    const broken = { from: () => { throw new Error('down') } } as never
    expect(await whatsAppSenderDecision(broken, 'own-co')).toEqual({ from: null, reason: 'lookup_failed' })
    expect(await whatsAppSenderDecision(null, 'own-co')).toEqual({ from: null, reason: 'lookup_failed' })
  })

  it('before migration 549 (no column yet) the old rule holds, so nobody is cut off', async () => {
    const noColumn = {
      from: () => ({
        select: (cols: string) => ({
          eq: () => ({
            maybeSingle: async () => cols.includes('whatsapp_shared_number')
              ? { data: null, error: { message: 'column tenants.whatsapp_shared_number does not exist' } }
              : { data: { whatsapp_number: null }, error: null },
          }),
        }),
      }),
    } as never
    expect(await whatsAppSenderFor(noColumn, 'new-co')).toBe(`whatsapp:${SHARED}`)
  })

  it('nothing in the app sets the flag, and the migration only keeps companies already on it', () => {
    const src = (f: string) => readFileSync(path.join(process.cwd(), f), 'utf8')
    const migration = src('supabase/migrations/549_whatsapp_held_messages.sql')
    expect(migration).toContain('ADD COLUMN IF NOT EXISTS whatsapp_shared_number BOOLEAN NOT NULL DEFAULT false')
    expect(migration).toContain('WHERE t.whatsapp_number IS NULL')
    expect(src('app/api/super-admin/tenants/[id]/whatsapp/route.ts')).not.toMatch(/whatsapp_shared_number\s*:/)
    expect(src('app/api/super-admin/tenants/[id]/whatsapp/route.ts')).toContain('.update({ whatsapp_number: checked.number })')
  })
})

describe('only a super admin sees or assigns held messages', () => {
  const src = (f: string) => readFileSync(path.join(process.cwd(), f), 'utf8')
  it('both routes require a super admin, and the assign route records the person', () => {
    const list = src('app/api/super-admin/whatsapp-held/route.ts')
    const assign = src('app/api/super-admin/whatsapp-held/[id]/assign/route.ts')
    expect(list).toContain('const auth = await requireSuperAdmin()')
    expect(assign).toContain('const auth = await requireSuperAdmin()')
    expect(assign).toContain('actor: { id: auth.user!.id, email: auth.user!.email ?? null }')
  })
  it('the table has row security on, no policy, and no grant to signed-in users', () => {
    const migration = src('supabase/migrations/549_whatsapp_held_messages.sql')
    expect(migration).toContain('ALTER TABLE public.whatsapp_held_messages ENABLE ROW LEVEL SECURITY;')
    expect(migration).not.toMatch(/CREATE POLICY/)
    expect(migration).toContain('REVOKE ALL ON public.whatsapp_held_messages FROM authenticated;')
  })
})
