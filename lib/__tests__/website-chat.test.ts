import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { createHmac, randomBytes } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

// ============================================================================
// The website chat end to end on the real schema: the signed call from the
// website, the team's answer, and what happens when the visitor has left.
// ============================================================================

const h = vi.hoisted(() => ({
  db: null as unknown, user: '', tenant: '', role: 'member',
  bells: [] as Array<{ title: string; message: string; link: string; dedupe_key: string }>,
  mails: [] as Array<{ to: string; html: string; replyTo?: string }>, mailWorks: true,
  whatsapps: [] as Array<{ to: string; body: string }>, whatsappWorks: true,
  // Trips to the database one after another (those made together count once), and what waits until the website has its answer.
  busy: 0, trips: 0, answeredAfter: 0, later: [] as Array<() => Promise<unknown>>,
}))
vi.mock('next/server', async original => ({ ...(await original<object>()), after: (work: () => Promise<unknown>) => { h.later.push(work) } }))
vi.mock('@/lib/supabase-server', () => ({
  createAdminClient: () => h.db,
  requireAuth: async () => ({ error: null, status: 200, supabase: h.db, tenant_id: h.tenant, user: { id: h.user }, role: h.role }),
}))
vi.mock('@/lib/notifications', () => ({ notifyTeam: async (b: never) => { h.bells.push(b) }, bellSnippet: (s: string) => s }))
vi.mock('@/lib/email-send', () => ({ sendMail: async (m: never) => { if (h.mailWorks) h.mails.push(m); return h.mailWorks ? { success: true } : { success: false, error: 'bounced before' } } }))
vi.mock('@/lib/whatsapp', () => ({ sendWhatsAppMessage: async (m: never) => { if (h.whatsappWorks) h.whatsapps.push(m); return h.whatsappWorks ? { success: true } : { success: false, error: 'They have not written on WhatsApp in the last 24 hours.' } } }))

// ---- a small stand-in for the Supabase client, over PGlite -----------------
const q = (c: string) => `"${c}"`
function client(pg: PGlite) {
  const run = async (sql: string, p: unknown[]) => {
    if (h.busy++ === 0) h.trips++
    try { return { data: (await pg.query(sql, p)).rows as Record<string, unknown>[], error: null } } catch (e) { return { data: null, error: { message: (e as Error).message, code: (e as { code?: string }).code } } } finally { h.busy-- }
  }
  const from = (table: string) => {
    let verb: 'select' | 'insert' | 'update' = 'select', rows: Record<string, unknown>[] = [], cols = '*', order = '', limit = '', conflict = '', one: false | 'maybe' | 'one' = false
    const where: string[] = [], p: unknown[] = []
    const val = (v: unknown) => { p.push(v); return `$${p.length}` }
    const go = async () => {
      let sql: string
      const names = rows[0] ? Object.keys(rows[0]) : []
      if (verb === 'insert') sql = `insert into ${q(table)} (${names.map(q)}) values ${rows.map(r => `(${names.map(n => val(r[n]))})`)} ${conflict} returning ${cols}`
      else if (verb === 'update') { const set = names.map(n => `${q(n)} = ${val(rows[0][n])}`); sql = `update ${q(table)} set ${set} ${clause()} returning ${cols}` }
      else sql = `select ${cols} from ${q(table)} ${clause()} ${order} ${limit}`
      const r = await run(sql, p)
      if (r.error || !one) return r
      if (one === 'one' && r.data!.length !== 1) return { data: null, error: { message: `${r.data!.length} rows` } }
      return { data: r.data![0] ?? null, error: null }
    }
    // Values are numbered as they come, so the filters wait for the SET.
    const filters: Array<() => string> = []
    const clause = () => { where.push(...filters.map(f => f())); return where.length ? `where ${where.join(' and ')}` : '' }
    const b: Record<string, unknown> = {
      select: (c = '*') => { cols = c; return b },
      insert: (r: never) => { verb = 'insert'; rows = [r].flat(); return b },
      upsert: (r: never, o: { onConflict: string }) => { verb = 'insert'; rows = [r].flat(); conflict = `on conflict (${o.onConflict}) do nothing`; return b },
      update: (r: never) => { verb = 'update'; rows = [r]; return b },
      eq: (c: string, v: unknown) => { filters.push(() => `${q(c)} = ${val(v)}`); return b },
      neq: (c: string, v: unknown) => { filters.push(() => `${q(c)} <> ${val(v)}`); return b },
      is: (c: string) => { filters.push(() => `${q(c)} is null`); return b },
      ilike: (c: string, v: unknown) => { filters.push(() => `${q(c)} ilike ${val(v)}`); return b },
      in: (c: string, v: unknown) => { filters.push(() => `${q(c)}::text = any(${val(v)}::text[])`); return b },
      order: (c: string) => { order = `order by ${q(c)}`; return b },
      limit: (l: number) => { limit = `limit ${l}`; return b },
      maybeSingle: () => { one = 'maybe'; return b }, single: () => { one = 'one'; return b },
      then: (ok: never, no: never) => go().then(ok, no),
    }
    return b
  }
  const rpc = async (fn: string, args: Record<string, unknown>) => {
    const r = await run(`select * from ${fn}(${Object.keys(args).map((k, i) => `${k} => $${i + 1}`)})`, Object.values(args).map(v => (v && typeof v === 'object' ? JSON.stringify(v) : v)))
    return fn === 'find_or_create_unified_conversation' && r.data ? { data: r.data[0][fn], error: null } : r
  }
  return { from, rpc }
}

const DIR = path.join(process.cwd(), 'supabase/migrations')
const STUBS = `
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), email TEXT, raw_user_meta_data JSONB, banned_until TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW());
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$SELECT 'authenticated'$$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$SELECT '{}'::jsonb$$;
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id TEXT PRIMARY KEY, name TEXT, public BOOLEAN DEFAULT false);
CREATE TABLE storage.objects (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id TEXT, name TEXT, owner UUID);
CREATE SCHEMA extensions;
`
let pg: PGlite
let other: string
let secret: string
let n = 0
const rows = async <R = Record<string, unknown>,>(sql: string, p: unknown[] = []) => (await pg.query<R>(sql, p)).rows
let hook: (r: never) => Promise<Response>
let reply: (r: never, c: never) => Promise<Response>
let change: (r: never, c: never) => Promise<Response>
let sendAwayReplies: typeof import('@/lib/website-chat/server')['sendAwayReplies']

const site = async (body: object, o: { secret?: string; dry?: boolean } = {}) => {
  const raw = JSON.stringify({ brand: 'alpha', ...body })
  const t = Math.floor(Date.now() / 1000)
  h.trips = 0
  const res = await hook(new Request('https://app.test/api/webhooks/website-chat', { method: 'POST', body: raw, headers: {
    'x-autoura-signature': `t=${t},v1=${createHmac('sha256', o.secret ?? secret).update(`${t}.${raw}`).digest('hex')}`, 'x-autoura-timestamp': String(t),
    ...(o.dry ? { 'x-autoura-dry-run': 'true' } : {}),
  } }) as never)
  h.answeredAfter = h.trips
  while (h.later.length) await h.later.shift()!()
  return { status: res.status, ...(await res.json()) } as { status: number; code?: string; data: { known: boolean; mode: string; replies: Array<{ id: string; content: string; sender_name: string | null }> } }
}
const said = (role: 'user' | 'assistant', content: string, id = `m${++n}`) => ({ id, role, content, created_at: new Date().toISOString() })
const conversation = () => `conv-${++n}`
const chatOf = async (c: string) => (await rows<{ id: string; mode: string; unified_conversation_id: string }>('select * from website_chats where site_conversation_id = $1', [c]))[0]
const answer = async (c: string, message: string) => {
  const res = await reply(new Request('https://app.test', { method: 'POST', body: JSON.stringify({ message }) }) as never, { params: Promise.resolve({ id: (await chatOf(c)).id }) } as never)
  return { status: res.status, ...(await res.json()) } as { status: number; id: string; away: unknown }
}
const leave = (c: string) => pg.query(`update website_chats set last_seen_at = now() - interval '2 minutes' where site_conversation_id = $1`, [c])

beforeAll(async () => {
  pg = new PGlite()
  await pg.exec(STUBS)
  for (const file of readdirSync(DIR).filter(f => f.endsWith('.sql') && f <= '565_website_chat.sql').sort()) {
    try { await pg.exec(readFileSync(path.join(DIR, file), 'utf8')) } catch { await pg.exec('ROLLBACK').catch(() => undefined) }
  }
  // Production has no such rule (checked 2026-12-28).
  await pg.exec('ALTER TABLE clients DROP CONSTRAINT IF EXISTS clients_client_source_check')
  h.db = client(pg)
  h.tenant = (await rows<{ id: string }>(`insert into tenants (company_name, contact_email) values ('Alpha Travel', 'office@alpha.test') returning id`))[0].id
  other = (await rows<{ id: string }>(`insert into tenants (company_name) values ('Other') returning id`))[0].id
  h.user = (await rows<{ id: string }>(`insert into auth.users (email) values ('nour@alpha.test') returning id`))[0].id
  await pg.query(`insert into team_members (tenant_id, user_id, name, email, role, is_active) values ($1,$2,'Nour','nour@alpha.test','agent',true)`, [h.tenant, h.user])
  await pg.query(`insert into concierge_brand_mappings (brand_key, tenant_id) values ('alpha',$1),('beta',$2)`, [h.tenant, other])
  await pg.query(`insert into tenant_features (tenant_id, concierge_enabled) values ($1,true),($2,false) on conflict (tenant_id) do update set concierge_enabled = excluded.concierge_enabled`, [h.tenant, other])
  process.env.EVENTS_SECRET_KEY = randomBytes(32).toString('base64')
  process.env.RESEND_FROM_EMAIL = 'Autoura <hello@autoura.test>'
  const { issueBrandSecret } = await import('@/lib/website-webhook-auth')
  const issued = await issueBrandSecret(h.db, { brandKey: 'alpha', actorId: h.user })
  if (!issued.ok) throw new Error(issued.error)
  secret = issued.secret
  hook = (await import('@/app/api/webhooks/website-chat/route')).POST as never
  reply = (await import('@/app/api/website-chats/[id]/messages/route')).POST as never
  change = (await import('@/app/api/website-chats/[id]/route')).PATCH as never
  ;({ sendAwayReplies } = await import('@/lib/website-chat/server'))
  vi.spyOn(console, 'warn').mockImplementation(() => {})
}, 180_000)
beforeEach(() => { h.bells = []; h.mails = []; h.whatsapps = []; h.mailWorks = true; h.whatsappWorks = true; h.role = 'member' })

describe('a visitor reaches the inbox', () => {
  it('not before they leave an email or a phone number', async () => {
    const c = conversation()
    expect((await site({ conversation_id: c, messages: [said('user', 'Hello')], present: true })).data).toEqual({ known: false, mode: 'ai', replies: [] })
    expect(await chatOf(c)).toBeUndefined()
    expect(h.bells).toEqual([])
  })

  it('with the whole chat as soon as they leave an email, once, and the bell rings once', async () => {
    const c = conversation()
    const talk = [said('user', 'Hello, 8 days in May?'), said('assistant', 'Lovely. Your email?'), said('user', 'Ann@Example.com')]
    const call = () => site({ conversation_id: c, visitor: { email: 'Ann@Example.com', language: 'en' }, messages: talk, present: true })
    expect((await call()).data).toEqual({ known: true, mode: 'ai', replies: [] })
    await call()
    const chat = await chatOf(c)
    expect(await rows('select author from website_chat_messages where chat_id = $1 order by created_at, author', [chat.id])).toHaveLength(3)
    const [u] = await rows('select contact_email, client_id is not null linked, total_messages t, awaiting_reply_since is not null waits from unified_conversations where id = $1', [chat.unified_conversation_id])
    expect(u).toEqual({ contact_email: 'ann@example.com', linked: true, t: 3, waits: true })
    expect(h.bells).toHaveLength(1)
    expect(h.bells[0]).toMatchObject({ title: 'ann@example.com is in the website chat', link: `/inbox?channel=all&id=${chat.unified_conversation_id}` })
  })

  it('joins the conversation and client the company already has', async () => {
    const [k] = await rows<{ id: string }>(`insert into clients (tenant_id, first_name, last_name, email, client_source, status) values ($1,'Old','Friend','old@example.com','email','lead') returning id`, [h.tenant])
    const [u] = await rows<{ id: string }>(`insert into unified_conversations (tenant_id, contact_name, contact_email, status) values ($1,'Old Friend','old@example.com','archived') returning id`, [h.tenant])
    const c = conversation()
    await site({ conversation_id: c, visitor: { email: 'old@example.com' }, messages: [said('user', 'Me again')] })
    expect((await chatOf(c)).unified_conversation_id).toBe(u.id)
    expect(await rows('select client_id, status from unified_conversations where id = $1', [u.id])).toEqual([{ client_id: k.id, status: 'active' }])
  })

  it('with only a phone number, and the email fills in later', async () => {
    const c = conversation()
    await site({ conversation_id: c, visitor: { phone: '+44 7700 900123' }, messages: [said('user', '+44 7700 900123')] })
    await site({ conversation_id: c, visitor: { phone: '+44 7700 900123', email: 'late@example.com', name: 'Late Lee' }, messages: [said('user', 'late@example.com')] })
    const chat = await chatOf(c)
    expect(await rows('select u.contact_phone, u.contact_email, k.email, k.phone from unified_conversations u join clients k on k.id = u.client_id where u.id = $1', [chat.unified_conversation_id]))
      .toEqual([{ contact_phone: '+447700900123', contact_email: 'late@example.com', email: 'late@example.com', phone: '+447700900123' }])
  })

  it('rings again when they ask for a person', async () => {
    const c = conversation()
    await site({ conversation_id: c, visitor: { email: 'ask@example.com' }, messages: [said('user', 'Hi')] })
    await site({ conversation_id: c, visitor: { email: 'ask@example.com' }, wants_person: true })
    await site({ conversation_id: c, visitor: { email: 'ask@example.com' }, wants_person: true })
    expect(h.bells.map(b => b.title)).toEqual(['ask@example.com is in the website chat', 'ask@example.com asks for a person in the website chat'])
  })

  it('and their words go when they delete the conversation', async () => {
    const c = conversation()
    await site({ conversation_id: c, visitor: { email: 'gone@example.com' }, messages: [said('user', 'my secret')] })
    await site({ conversation_id: c, deleted: true })
    const chat = await chatOf(c)
    expect(await rows('select content from website_chat_messages where chat_id = $1', [chat.id])).toEqual([{ content: '[deleted by the visitor]' }])
    expect(await rows('select visitor_email, visitor_phone from website_chats where id = $1', [chat.id])).toEqual([{ visitor_email: null, visitor_phone: null }])
  })
})

// Each trip took 0.2 s in production, and the website gives up after 4 s (2026-12-28).
describe('the visitor does not wait long', () => {
  it('for a new chat, a message, more details, or a look for news', async () => {
    const c = conversation()
    const who = { phone: `+4477009${String(10000 + n).slice(-5)}` }
    const trips: Record<string, number> = {}
    const call = async (what: string, body: object) => { await site({ conversation_id: c, visitor: who, present: true, ...body }); trips[what] = h.answeredAfter }
    await call('new', { messages: [said('user', 'Hello')] })
    await call('message', { messages: [said('user', 'And hotels?')] })
    await call('details', { visitor: { ...who, email: `d${n}@example.com`, name: 'Dee' }, messages: [said('user', 'my email')] })
    await call('news', {})
    expect(trips).toEqual({ new: 8, message: 5, details: 6, news: 5 })
  })

  it('and gets the answer when the bell does not ring', async () => {
    const c = conversation()
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const push = h.bells.push
    h.bells.push = () => { throw new Error('no bell') }
    expect((await site({ conversation_id: c, visitor: { email: 'nobell@example.com' }, messages: [said('user', 'Hi')] })).status).toBe(200)
    h.bells.push = push
    expect(quiet).toHaveBeenCalledWith('website chat: the bell did not ring:', 'no bell')
    quiet.mockRestore()
  })
})

describe('who may call', () => {
  it('only with the brand\'s own secret, for its own company, where the concierge is on', async () => {
    const body = { conversation_id: conversation(), visitor: { email: 'x@example.com' }, messages: [said('user', 'x')] }
    expect((await site(body, { secret: 'wrong' })).status).toBe(401)
    expect(await site({ ...body, brand: 'beta' })).toMatchObject({ status: 403, code: 'brand_mismatch' })
    await pg.query('update tenant_features set concierge_enabled = false where tenant_id = $1', [h.tenant])
    expect(await site(body)).toMatchObject({ status: 403, code: 'concierge_disabled' })
    await pg.query('update tenant_features set concierge_enabled = true where tenant_id = $1', [h.tenant])
    expect((await site(body, { dry: true })).status).toBe(200)
    expect(await chatOf(body.conversation_id)).toBeUndefined()
  })
  it('refuses what it cannot read', async () => {
    expect((await site({ messages: [] })).status).toBe(422)
    expect((await site({ conversation_id: 'c', messages: [{ role: 'system', id: '1', content: 'x' }] })).status).toBe(422)
  })
})

describe('the team answers', () => {
  const known = async (visitor: object = {}) => {
    const c = conversation()
    const who = { email: `v${n}@example.com`, ...visitor }
    await site({ conversation_id: c, visitor: who, messages: [said('user', 'Hello')], present: true })
    return c
  }

  it('in the chat while they are there; the AI stops, and the website gets it until it says it has it', async () => {
    const c = await known()
    const sent = await answer(c, 'Hello, Nour here.')
    expect(sent).toMatchObject({ status: 200, away: null })
    const news = await site({ conversation_id: c, present: true })
    expect(news.data).toMatchObject({ known: true, mode: 'team', replies: [{ id: sent.id, content: 'Hello, Nour here.', sender_name: 'Nour' }] })
    expect((await site({ conversation_id: c, received: [sent.id] })).data.replies).toEqual([])
    expect(h.mails).toEqual([])
    const [u] = await rows('select awaiting_reply_since waits, (select name from team_members t where t.id = assigned_team_member_id) who from unified_conversations where id = $1', [(await chatOf(c)).unified_conversation_id])
    expect(u).toEqual({ waits: null, who: 'Nour' })
  })

  it('by email when they have left, once', async () => {
    const c = await known({ email: 'left@example.com' })
    await leave(c)
    expect((await answer(c, 'Here is <your> plan')).away).toEqual({ channel: 'email' })
    expect(h.mails).toHaveLength(1)
    expect(h.mails[0]).toMatchObject({ to: 'left@example.com', replyTo: 'office@alpha.test' })
    expect(h.mails[0].html).toContain('Here is &lt;your&gt; plan')
    await sendAwayReplies(h.db as never, null)
    expect(h.mails).toHaveLength(1)
    // And it is there when they come back.
    expect((await site({ conversation_id: c, present: true })).data.replies).toHaveLength(1)
  })

  it('by WhatsApp when the email cannot go, and says so when neither can', async () => {
    const c = await known({ email: 'bad@example.com', phone: '+447700900555' })
    await leave(c)
    h.mailWorks = false
    expect((await answer(c, 'One')).away).toEqual({ channel: 'whatsapp' })
    expect(h.whatsapps).toMatchObject([{ to: '+447700900555', body: 'One' }])
    h.whatsappWorks = false
    expect((await answer(c, 'Two')).away).toEqual({ channel: 'none', error: 'Email: bounced before WhatsApp: They have not written on WhatsApp in the last 24 hours.' })
  })

  it('by the timer when they left before the website took it', async () => {
    const c = await known({ email: 'closed@example.com' })
    const sent = await answer(c, 'Are you there?')
    expect(sent.away).toBeNull()
    await leave(c)
    await pg.query(`update website_chat_messages set created_at = now() - interval '2 minutes' where id = $1`, [sent.id])
    expect(await sendAwayReplies(h.db as never, null)).toEqual([{ channel: 'email' }])
    expect(h.mails[0].to).toBe('closed@example.com')
  })

  it('and hands the chat back to the AI; until then each message rings', async () => {
    const c = await known()
    await answer(c, 'Hi')
    h.bells = []
    expect((await site({ conversation_id: c, messages: [said('user', 'And hotels?')], present: true })).data.mode).toBe('team')
    expect(h.bells.map(b => b.message)).toEqual(['And hotels?'])
    const to = async (mode: string) => (await change(new Request('https://app.test', { method: 'PATCH', body: JSON.stringify({ mode }) }) as never, { params: Promise.resolve({ id: (await chatOf(c)).id }) } as never)).status
    expect(await to('nobody')).toBe(400)
    expect(await to('ai')).toBe(200)
    expect((await site({ conversation_id: c, messages: [said('user', 'Thanks')], present: true })).data.mode).toBe('ai')
    expect(h.bells).toHaveLength(1)
  })

  it('but not a viewer, and not another company', async () => {
    const c = await known()
    h.role = 'viewer'
    expect((await answer(c, 'Hi')).status).toBe(403)
    h.role = 'member'
    const mine = h.tenant
    h.tenant = other
    expect((await answer(c, 'Hi')).status).toBe(404)
    h.tenant = mine
    expect((await chatOf(c)).mode).toBe('ai')
  })
})
