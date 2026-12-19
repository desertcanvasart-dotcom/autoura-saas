import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import { clientOfStopToken, stopToken, stopUrl } from '@/lib/past-clients-link'
import { cleanSubject, pastClientTarget } from '@/lib/agents/past-client'
import { MAX_NEW_A_DAY, taskFields, writable, snapshotOf } from '@/lib/past-clients-tasks'
import { approveIntent, requiredRole, type ApprovalStore, type Executors, type IntentRow, type Person } from '@/lib/approvals/decide'
import { hasMessage, INTENT_KINDS } from '@/lib/agents/intents'
import { systemPrompt } from '@/lib/agents/runtime/run'
import type { PastClient } from '@/lib/past-clients'

// docs/plans/PAST-CLIENT-AGENT.md, stage B: the agent proposes one email to a
// past client; a person reads it, may change it, and approves it.

beforeAll(() => { process.env.PAST_CLIENT_LINK_SECRET = 'test-secret-for-past-client-links' })

const ID = '11111111-2222-4333-8444-555555555555'
const pc = (o: Partial<PastClient> = {}): PastClient => ({
  id: ID, name: 'Anna Demo', email: 'anna@example.com', phone: null, language: 'en', reason: 'trip', since: '2026-01-10',
  due_on: '2026-12-10', due: true, note: null, written_at: null, ...o,
})

describe('the "don\'t write again" link', () => {
  it('names the client, and only a link made here works', () => {
    const t = stopToken(ID)
    expect(clientOfStopToken(t)).toBe(ID)
    expect(clientOfStopToken(`${ID}.${'x'.repeat(32)}`)).toBeNull()
    expect(clientOfStopToken(t.replace(ID, '11111111-2222-4333-8444-555555555556'))).toBeNull()
    expect(clientOfStopToken('nonsense')).toBeNull()
    expect(clientOfStopToken(null)).toBeNull()
    expect(stopUrl('https://app.example.com/', ID)).toBe(`https://app.example.com/stop/${t}`)
  })

  it('opening the page changes nothing; the button does', () => {
    const page = fs.readFileSync('app/stop/[token]/page.tsx', 'utf8')
    expect(page).toContain("'use server'")
    const beforeAction = page.slice(0, page.indexOf('async function stop('))
    expect(beforeAction).not.toMatch(/\.update\(/)
    expect(fs.readFileSync('middleware.ts', 'utf8')).toContain("'/stop',")
  })
})

describe('the proposal', () => {
  it('a subject line is checked', () => {
    expect(cleanSubject('  A new trip?  ')).toEqual({ ok: true, subject: 'A new trip?' })
    expect(cleanSubject('')).toMatchObject({ ok: false })
    expect(cleanSubject('x'.repeat(121))).toMatchObject({ ok: false })
    expect(cleanSubject('Hello {{name}}')).toMatchObject({ ok: false })
  })

  it('only to a client due now, at the address on file', () => {
    expect(pastClientTarget(null, 'S', 'M', null)).toMatchObject({ ok: false, code: 'not_due' })
    expect(pastClientTarget(pc({ due: false, due_on: '2027-03-01' }), 'S', 'M', null)).toMatchObject({ ok: false, code: 'not_due' })
    expect(pastClientTarget(pc({ email: null }), 'S', 'M', null)).toMatchObject({ ok: false, code: 'no_recipient' })
    const ok = pastClientTarget(pc(), 'A new trip?', 'Dear Anna', 'task-1')
    expect(ok).toMatchObject({ ok: true, target: { preview: { why: 'Their last trip ended on 10 January 2026.' } } })
    expect(ok).toMatchObject({ ok: true, target: { targetTable: 'clients', payload: { client_id: ID, recipient: 'anna@example.com', subject: 'A new trip?', message: 'Dear Anna', task_id: 'task-1' } } })
  })

  it('is email only, worded by the agent, and any staff member may approve it', () => {
    expect(INTENT_KINDS['client.past_trip']).toEqual({ scope: 'messages:draft', channels: ['email'] })
    expect(hasMessage('client.past_trip')).toBe(true)
    expect(requiredRole({ kind: 'client.past_trip', payload: {} })).toBe('staff')
  })

  it('migration 545 allows the kind and the table, with the draft permission', () => {
    const sql = fs.readFileSync('supabase/migrations/545_past_client_agent.sql', 'utf8')
    expect(sql).toContain("'whatsapp.follow_up', 'client.past_trip'")
    expect(sql).toContain("'suppliers', 'clients'")
    expect(sql).toContain("WHEN p_kind IN ('whatsapp.follow_up', 'client.past_trip') THEN 'messages:draft'")
  })
})

describe('the tasks', () => {
  it('only for those due now with an email; at most 5 new a day', () => {
    expect(writable([pc(), pc({ id: 'b', email: null }), pc({ id: 'c', due: false })]).map(c => c.id)).toEqual([ID])
    expect(MAX_NEW_A_DAY).toBe(5)
  })

  it('says why, and remembers which time they were due', () => {
    const f = taskFields(pc({ note: 'Cairo and a Nile cruise' }))
    expect(f.title).toBe('Write to Anna Demo about a new trip')
    expect(String(f.description)).toContain('Their last trip ended on 10 January 2026.')
    expect(String(f.description)).toContain('Their trip: Cairo and a Nile cruise.')
    expect(snapshotOf(f as { generation_snapshot: unknown })).toEqual({ due_on: '2026-12-10' })
    expect(String(taskFields(pc({ reason: 'lost', since: '2026-02-01' })).description)).toContain('not the right time')
  })
})

describe('the agent is told how', () => {
  it('one email, no price, no discount but a live sale, nothing to someone unhappy', () => {
    const p = systemPrompt({ name: 'Nour', scopes: ['messages:read', 'messages:draft'], instructions: null } as never, 'Demo Tours', '2026-12-18')
    expect(p).toContain('When the task\'s service_type is past_client:')
    expect(p).toContain('Propose ONE email')
    expect(p).toContain('No price in the email, and never a discount')
    expect(p).toContain('a complaint, a refund, a bad review')
  })
})

describe('approving', () => {
  const T = 't1'
  const built = pastClientTarget(pc(), 'A new trip?', 'Dear Anna, the agent wrote this.', 'task-1')
  if (!built.ok) throw new Error('fixture')
  const intent: IntentRow = {
    id: 'i1', tenant_id: T, agent_id: 'a1', agent_name: 'Nour', kind: 'client.past_trip', target_table: 'clients', target_id: ID,
    payload: built.target.payload, preview: built.target.preview, target_fingerprint: built.target.fingerprint, reason: null,
    status: 'proposed', expires_at: '2026-12-25T00:00:00Z', result: null, task_id: 'task-1',
  }
  const member: Person = { id: 'u2', name: 'Sam', role: 'member', tenantId: T }

  function fakes(now: PastClient | null) {
    const sent: Array<Record<string, unknown>> = []
    const finished: Array<Record<string, unknown>> = []
    const store = {
      async getIntent() { return intent },
      async claim(_t: string, _id: string, to: string) { return { ...intent, status: to } },
      async finish(_t: string, _id: string, from: string, patch: Record<string, unknown>) { finished.push({ from, ...patch }) },
      async pastClient(i: IntentRow) { return pastClientTarget(now, String(i.payload.subject), String(i.payload.message), 'task-1') },
    } as unknown as ApprovalStore
    const run = {
      async supplierMail(_i: IntentRow, p: Record<string, unknown>) {
        return { ok: true, email: { to: p.recipient, subject: p.subject, html: String(p.message) }, async send() { sent.push(p); return { ok: true, detail: { emailed: p.recipient } } } }
      },
    } as unknown as Executors
    return { store, run, sent, finished }
  }

  it('sends the words the person approved, edited or not', async () => {
    const f = fakes(pc())
    const r = await approveIntent(f.store, f.run, member, intent, { message: 'Dear Anna, my own words.' })
    expect(r.status).toBe(200)
    expect(f.sent).toEqual([expect.objectContaining({ recipient: 'anna@example.com', message: 'Dear Anna, my own words.' })])
    expect(f.finished.at(-1)).toMatchObject({ status: 'executed' })
  })

  it('sends nothing when they asked to stop, or somebody wrote meanwhile', async () => {
    for (const now of [null, pc({ written_at: '2026-12-17T10:00:00Z' })]) {
      const f = fakes(now)
      const r = await approveIntent(f.store, f.run, member, intent, {})
      expect(r).toMatchObject({ status: 409, body: { code: 'changed' } })
      expect(f.sent).toEqual([])
    }
  })
})
