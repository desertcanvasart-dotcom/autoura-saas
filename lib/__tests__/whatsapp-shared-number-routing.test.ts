import { clientRpc } from './_client-rpc'
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { NextRequest } from 'next/server'

// ============================================
// The shared WhatsApp number never guesses the company (migrations 549, 567).
//
// A message to the shared number went to whichever company had most recently
// spoken to that phone (conversational CRM audit, X1). Now:
//   - a company's own number: that company;
//   - the shared number: filed only when there is proof the phone is exactly
//     ONE company's contact: a super admin's assignment, or a message our
//     server delivered from that number to that phone. A conversation proves
//     nothing: any login can create one (567);
//   - two or more, or none: held for a super admin. Never dropped, never
//     guessed, and the super admins are told;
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
      not: (col: string, _op: string, v: unknown) => { filters.push(r => (r[col] ?? null) !== v); return c },
      gte: (col: string, v: string) => { filters.push(r => typeof r[col] === 'string' && (r[col] as string) >= v); return c },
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
const mails: Array<{ to: string; subject: string; html: string }> = []
let mailFails = false
let later: Array<() => unknown> = []
/** What the webhook left for after its answer. */
const runLater = async () => { for (const job of later.splice(0)) await job() }
vi.mock('@/lib/email', () => ({
  sendSystemEmail: async (m: { to: string; subject: string; html: string }) => {
    if (mailFails) throw new Error('mail is down')
    mails.push(m)
    return { sent: true }
  },
}))
vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => db() }))
vi.mock('next/server', async (orig) => ({
  ...(await orig<typeof import('next/server')>()),
  after: (job: () => unknown) => { later.push(job) },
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
  mails.length = 0
  mailFails = false
  later = []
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
    whatsapp_outbound: [],
    clients: [],
  }
  process.env.TWILIO_WHATSAPP_FROM = `whatsapp:${SHARED}`
  process.env.TWILIO_AUTH_TOKEN = 'test'
  process.env.SUPER_ADMIN_EMAILS = 'admin@example.test, second@example.test'
  delete process.env.ALERT_WEBHOOK_URL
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

/** Our server's own record that a company's message reached the phone. */
const sent = (tenant: string, over: Row = {}) =>
  ({ id: `out-${tenant}-${++seq}`, tenant_id: tenant, from_number: SHARED, to_number: PHONE, status: 'delivered', ...over })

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

  it('to the shared number, from a phone our server delivered exactly one company’s message to, is filed there', async () => {
    tables.whatsapp_conversations.push(conv('co-a', '2026-12-20'))
    tables.whatsapp_outbound.push(sent('co-a'))
    const res = await POST(inbound(SHARED))
    expect(res.status).toBe(200)
    expect(tables.whatsapp_messages).toHaveLength(1)
    expect(tables.whatsapp_messages[0]).toMatchObject({ tenant_id: 'co-a', conversation_id: 'conv-co-a' })
    expect(tables.whatsapp_held_messages).toHaveLength(0)
  })

  it('a conversation somebody created draws nothing to their company', async () => {
    // co-b's login opened a chat for co-a's customer, and typed a message row into it.
    tables.whatsapp_conversations.push(conv('co-b', '2026-12-25'))
    tables.whatsapp_messages.push({ id: 'typed', tenant_id: 'co-b', conversation_id: 'conv-co-b', message_sid: 'typed', direction: 'inbound' })
    await POST(inbound(SHARED))
    expect(tables.whatsapp_messages.map(m => m.id)).toEqual(['typed'])
    expect(tables.whatsapp_held_messages).toHaveLength(1)
    expect(tables.whatsapp_held_messages[0]).toMatchObject({ reason: 'no_company' })
  })

  it('nor away from the company with the proof', async () => {
    tables.whatsapp_conversations.push(conv('co-a', '2026-12-01'), conv('co-b', '2026-12-25'))
    tables.whatsapp_outbound.push(sent('co-a'))
    await POST(inbound(SHARED))
    expect(tables.whatsapp_messages.map(m => m.tenant_id)).toEqual(['co-a'])
  })

  it.each([
    ['one that never arrived', { status: 'failed' }],
    ['one not reported delivered', { status: 'sent' }],
    ['one from another number', { from_number: OWN }],
    ['one from before the number was recorded', { from_number: null }],
    ['one to another phone', { to_number: '+201009999999' }],
    ['a platform send with no company', { tenant_id: null }],
  ])('a send is no proof when it is %s', async (_name, over) => {
    tables.whatsapp_outbound.push(sent('co-a', over))
    await POST(inbound(SHARED))
    expect(tables.whatsapp_messages).toHaveLength(0)
    expect(tables.whatsapp_held_messages).toHaveLength(1)
  })

  it('to the shared number, from a phone TWO companies are proven for, is held — not given to the latest', async () => {
    tables.whatsapp_outbound.push(sent('co-a'), sent('co-b'))
    const res = await POST(inbound(SHARED))
    expect(res.status).toBe(200)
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

  it('a client record does not file it', async () => {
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

describe('a held message is not left unseen', () => {
  it('every super admin is emailed: no message text, only the end of the number', async () => {
    await POST(inbound(SHARED, 'SM1', 'My passport is lost'))
    await runLater()
    expect(mails.map(m => m.to)).toEqual(['admin@example.test', 'second@example.test'])
    expect(mails[0].html).toContain('…4567')
    expect(mails[0].html).toContain('/super-admin/whatsapp-held')
    expect(mails[0].html).not.toContain(PHONE)
    expect(mails[0].html).not.toContain('passport')
    expect(tables.whatsapp_held_messages[0].alerted_at).toBeTruthy()
  })
  it('ten lines from one phone in the hour are one alert; a new hour is a new one', async () => {
    await POST(inbound(SHARED, 'SM1')); await runLater()
    await POST(inbound(SHARED, 'SM2')); await runLater()
    expect(mails).toHaveLength(2)
    tables.whatsapp_held_messages[0].alerted_at = new Date(Date.now() - 2 * 3600e3).toISOString()
    await POST(inbound(SHARED, 'SM3')); await runLater()
    expect(mails).toHaveLength(4)
  })
  it('an alert that failed loses nothing, and the next message tries again', async () => {
    mailFails = true
    expect((await POST(inbound(SHARED, 'SM1'))).status).toBe(200); await runLater()
    expect(tables.whatsapp_held_messages[0].alerted_at ?? null).toBeNull()
    mailFails = false
    await POST(inbound(SHARED, 'SM2')); await runLater()
    expect(mails).toHaveLength(2)
  })
  it('a message that was filed alerts nobody', async () => {
    tables.whatsapp_outbound.push(sent('co-a'))
    await POST(inbound(SHARED)); await POST(inbound(OWN, 'SM2')); await runLater()
    expect(mails).toHaveLength(0)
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
    tables.whatsapp_outbound.push(sent('co-a'), sent('co-b'))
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

  it('and another company’s conversation with that phone changes nothing', async () => {
    await assignHeldMessage(db(), { heldId: await hold('SM1'), tenantId: 'co-a', actor })
    tables.whatsapp_conversations.push(conv('co-b', '2099-01-01'))
    await POST(inbound(SHARED, 'SM2'))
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
