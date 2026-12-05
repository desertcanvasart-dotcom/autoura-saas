import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { execSync } from 'child_process'
import { EVENT_CATALOGUE, EVENT_TYPES, type QueuedEvent } from '@/lib/events/catalogue'
import { runEventsCycle, BUILD_BATCH } from '@/lib/events/worker'
import { nextAttempt, shouldDisable, MAX_ATTEMPTS, DISABLE_AFTER_FAILURES } from '@/lib/events/policy'
import { checkWebhookUrl, isPrivateAddress, assertPublicDestination } from '@/lib/events/url-safety'
import { sealSecret, openSecret, newSigningSecret } from '@/lib/events/secrets'
import { eventHeaders } from '@/lib/events/signing'
import { validateSubscriptionInput } from '@/lib/events/subscriptions'
import { viewIsNewVisit } from '@/lib/events/record'
import { verifyConciergeSignature } from '@/lib/concierge-webhook-auth'
import type { ClaimedDelivery, EventsStore, FinishInput } from '@/lib/events/store'
import type { DeliveryResult } from '@/lib/events/deliver'

// ============================================================================
// Outbound events, TypeScript half (docs/integrations/PLAN.md Part A):
// the catalogue's contract, payloads free of personal data, signing a
// receiver can verify, URL safety, retry/disable policy, and the worker cycle.
// The SQL half is outbound-events-migration.test.ts.
// ============================================================================

const ORIGINAL_KEY = process.env.EVENTS_SECRET_KEY
beforeAll(() => { process.env.EVENTS_SECRET_KEY = 'test-key-for-outbound-events-0123456789' })
afterAll(() => { process.env.EVENTS_SECRET_KEY = ORIGINAL_KEY })

const CO = '00000000-0000-4000-8000-00000000000a'
const ENTITY = '00000000-0000-4000-8000-0000000000e1'
const OTHER = '00000000-0000-4000-8000-0000000000e2'

// ---------- the catalogue ----------

describe('catalogue', () => {
  it('every type has a definition, and every definition a type', () => {
    expect(Object.keys(EVENT_CATALOGUE).sort()).toEqual([...EVENT_TYPES].sort())
  })

  it('no payload field can carry personal data, prices or message text', () => {
    const forbidden = /name|email|phone|whatsapp|body|message|note|cost|price|total|amount|address|passport/i
    for (const type of EVENT_TYPES) {
      const fields = Object.keys(EVENT_CATALOGUE[type].data.shape)
      // An id is never content: message_id names the message, it doesn't carry it.
      for (const f of fields) expect(!f.endsWith('_id') && forbidden.test(f), `${type}.${f}`).toBe(false)
    }
  })

  it('every code-sourced type is recorded by at least one route through recordEvent', () => {
    const code = EVENT_TYPES.filter(t => EVENT_CATALOGUE[t].source === 'code')
    expect(code.length).toBeGreaterThan(0)
    for (const type of code) {
      const hits = execSync(`grep -rl "type: '${type}'" app lib --include=*.ts --include=*.tsx || true`, { cwd: process.cwd() }).toString()
        .split('\n').filter(f => f && !f.includes('__tests__') && !f.startsWith('lib/events/'))
      expect(hits.length, `${type} has no recordEvent call site`).toBeGreaterThan(0)
      for (const f of hits) expect(fs.readFileSync(path.join(process.cwd(), f), 'utf8')).toContain('recordEvent(')
    }
  })

  it('payloads are rejected when they carry anything the schema does not list', () => {
    const r = EVENT_CATALOGUE['lead.created'].data.safeParse({ client_id: ENTITY, from: null, to: 'lead', lead_source: 'website', full_name: 'X' })
    expect(r.success).toBe(false)
  })
})

// ---------- policy ----------

describe('retry and disable policy', () => {
  const now = new Date('2026-12-01T10:00:00Z')
  it('retries on a growing schedule, then gives up', () => {
    expect(nextAttempt(1, now)).toEqual({ dead: false, at: new Date('2026-12-01T10:01:00Z') })
    expect(nextAttempt(2, now)).toEqual({ dead: false, at: new Date('2026-12-01T10:05:00Z') })
    expect(nextAttempt(MAX_ATTEMPTS - 1, now)).toEqual({ dead: false, at: new Date('2026-12-02T10:00:00Z') })
    expect(nextAttempt(MAX_ATTEMPTS, now)).toEqual({ dead: true })
  })
  it('switches off after 50 failures in a row or a day of failing', () => {
    expect(shouldDisable(DISABLE_AFTER_FAILURES - 1, null, now)).toBeNull()
    expect(shouldDisable(DISABLE_AFTER_FAILURES, null, now)).toMatch(/50 deliveries/)
    expect(shouldDisable(3, '2026-11-30T09:59:00Z', now)).toMatch(/24 hours/)
    expect(shouldDisable(3, '2026-12-01T09:00:00Z', now)).toBeNull()
  })
})

// ---------- URL safety ----------

describe('webhook URLs', () => {
  it('accepts public https URLs only', () => {
    expect(checkWebhookUrl('https://hooks.mycompany.com/autoura').ok).toBe(true)
    for (const bad of [
      'http://hooks.mycompany.com', 'https://localhost/x', 'https://127.0.0.1/x', 'https://10.0.0.5/x',
      'https://169.254.169.254/latest', 'https://[::1]/x', 'https://web.railway.internal/x', 'https://intranet/x',
      'https://user:pw@hooks.mycompany.com/', 'https://hooks.mycompany.com:8443/', 'ftp://x.com', 'not a url', '',
    ]) expect(checkWebhookUrl(bad).ok, bad).toBe(false)
  })
  it('knows the private ranges', () => {
    for (const a of ['10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '127.0.0.1', '169.254.1.1', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1'])
      expect(isPrivateAddress(a), a).toBe(true)
    for (const a of ['8.8.8.8', '172.32.0.1', '1.1.1.1', '2606:4700::1111'])
      expect(isPrivateAddress(a), a).toBe(false)
  })
  it('the real sender refuses a private destination without sending anything', async () => {
    const { httpsSender } = await import('@/lib/events/deliver')
    for (const url of ['https://127.0.0.1/hook', 'https://localhost/hook', 'http://example.com/hook']) {
      const r = await httpsSender(url, {}, '{}')
      expect(r.ok, url).toBe(false)
      expect(r.httpStatus, url).toBeNull()
    }
  })

  it('refuses a public name that resolves to a private address at delivery time', async () => {
    await expect(assertPublicDestination(new URL('https://evil.example.com/'), async () => ['93.184.216.34', '10.0.0.7'])).rejects.toThrow(/private/)
    await expect(assertPublicDestination(new URL('https://ok.example.com/'), async () => ['93.184.216.34'])).resolves.toBeUndefined()
  })
})

// ---------- secrets and signing ----------

describe('secrets and signatures', () => {
  it('seals and opens a secret; a sealed value is not the secret', () => {
    const s = newSigningSecret()
    expect(s).toMatch(/^whsec_/)
    const sealed = sealSecret(s)
    expect(sealed).not.toContain(s)
    expect(openSecret(sealed)).toBe(s)
  })

  it('a receiver using the inbound verifier accepts the signature, with either secret during a rotation', () => {
    const body = JSON.stringify({ id: 'evt_1', type: 'lead.created' })
    const t = Math.floor(Date.now() / 1000)
    const headers = eventHeaders({ secrets: ['new-secret', 'old-secret'], rawBody: body, eventId: 'evt_1', eventType: 'lead.created', schemaVersion: 1, deliveryId: 7, timestamp: t })
    expect(headers['x-autoura-event']).toBe('lead.created')
    expect(headers['x-autoura-schema-version']).toBe('1')
    expect(headers['x-request-id']).toBe('evt_1')
    // The inbound verifier reads the LAST v1 — check each secret against its own header.
    const one = (secret: string) => eventHeaders({ secrets: [secret], rawBody: body, eventId: 'evt_1', eventType: 'lead.created', schemaVersion: 1, deliveryId: 7, timestamp: t })
    for (const secret of ['new-secret', 'old-secret']) {
      const h = one(secret)
      expect(headers['x-autoura-signature']).toContain(h['x-autoura-signature'].split(',')[1])
      const v = verifyConciergeSignature({ rawBody: body, signatureHeader: h['x-autoura-signature'], timestampHeader: h['x-autoura-timestamp'], secrets: [{ label: 'current', secret }] } as never)
      expect(v.ok, secret).toBe(true)
    }
  })
})

// ---------- validation ----------

describe('subscription input', () => {
  it('needs a URL and at least one known event to create', () => {
    expect(validateSubscriptionInput({ url: 'https://a.example.com/h', event_types: ['lead.created', 'lead.created'] }, 'create'))
      .toEqual({ ok: true, value: { url: 'https://a.example.com/h', event_types: ['lead.created'] } })
    expect(validateSubscriptionInput({ url: 'https://a.example.com/h', event_types: [] }, 'create').ok).toBe(false)
    expect(validateSubscriptionInput({ url: 'https://a.example.com/h', event_types: ['lead.deleted'] }, 'create').ok).toBe(false)
    expect(validateSubscriptionInput({ event_types: ['lead.created'] }, 'create').ok).toBe(false)
  })
  it('an update may change any one thing', () => {
    expect(validateSubscriptionInput({ description: '  CRM  ' }, 'update')).toEqual({ ok: true, value: { description: 'CRM' } })
    expect(validateSubscriptionInput({ url: 'http://x.com' }, 'update').ok).toBe(false)
  })
})

describe('itinerary.viewed throttle', () => {
  it('one event per share per hour', () => {
    const now = new Date('2026-12-01T10:00:00Z')
    expect(viewIsNewVisit(null, now)).toBe(true)
    expect(viewIsNewVisit('2026-12-01T09:30:00Z', now)).toBe(false)
    expect(viewIsNewVisit('2026-12-01T08:59:59Z', now)).toBe(true)
  })
})

// ---------- the worker cycle, against a fake store ----------

function fakeStore(queued: QueuedEvent[], rows: Record<string, Record<string, unknown>>, deliveries: ClaimedDelivery[]) {
  const fanned: Array<{ id: number; payload: Record<string, unknown>; v: number }> = []
  const setAside: Array<{ id: number; error: string }> = []
  const finished: FinishInput[] = []
  const disabled: string[] = []
  let failures = 0
  const store: EventsStore = {
    claimUnbuilt: async () => queued.splice(0),
    read: async (table, id, cols) => {
      const row = rows[`${table}:${id}`]
      if (!row) return null
      return Object.fromEntries(cols.map(c => [c, row[c] ?? null]))
    },
    fanOut: async (id, payload, v) => { fanned.push({ id, payload, v }); return 1 },
    setBuildError: async (id, error) => { setAside.push({ id, error }) },
    claimDeliveries: async () => deliveries.splice(0),
    finishDelivery: async i => {
      finished.push(i)
      failures = i.ok ? 0 : failures + 1
      return { subscription_id: 'sub-1', consecutive_failures: failures, failing_since: i.ok ? null : '2026-11-30T09:00:00Z' }
    },
    disableSubscription: async id => { disabled.push(id); return { tenant_id: CO, url: 'https://a.example.com/h' } },
    beat: async () => {},
    prune: async () => 0,
  }
  return { store, fanned, setAside, finished, disabled }
}

const queued = (over: Partial<QueuedEvent>): QueuedEvent => ({
  id: 1, company_id: CO, event_type: 'lead.created', entity_table: 'clients', entity_id: ENTITY,
  from_status: null, to_status: 'lead', source: 'trigger', occurred_at: '2026-12-01T09:59:00Z', ...over,
})

const claimed = (over: Partial<ClaimedDelivery> = {}): ClaimedDelivery => ({
  delivery_id: 11, event_id: 1, subscription_id: 'sub-1', tenant_id: CO, attempts: 0,
  event_type: 'lead.created', schema_version: 1, payload: { id: 'evt_1', type: 'lead.created', data: {} },
  url: 'https://a.example.com/h', secret_ciphertext: '', previous_secret_ciphertext: null, previous_secret_expires_at: null, ...over,
})

describe('485 payloads', () => {
  const now = () => new Date('2026-12-01T10:00:00Z')
  const okSend = async (): Promise<DeliveryResult> => ({ ok: true, httpStatus: 200, error: null, durationMs: 5 })
  const WA = '00000000-0000-4000-8000-0000000000aa'
  const UNI = '00000000-0000-4000-8000-0000000000bb'
  const LINE = '00000000-0000-4000-8000-0000000000cc'

  it('a WhatsApp message names its inbox conversation and client, never its text', async () => {
    const f = fakeStore([queued({ event_type: 'message.received', entity_table: 'whatsapp_messages', to_status: 'inbound' })], {
      [`whatsapp_messages:${ENTITY}`]: { conversation_id: WA, message_text: 'Hello, my passport is X123' },
      [`unified_conversations:${WA}`]: { id: UNI, client_id: OTHER },
    }, [])
    await runEventsCycle({ store: f.store, send: okSend, alertDisabled: async () => {}, now })
    expect(f.fanned[0].payload.data).toEqual({ message_id: ENTITY, channel: 'whatsapp', direction: 'inbound', conversation_id: UNI, client_id: OTHER })
    expect(JSON.stringify(f.fanned)).not.toContain('passport')
  })

  it("a WhatsApp message takes the thread's client when the inbox conversation has none yet", async () => {
    const f = fakeStore([queued({ event_type: 'message.received', entity_table: 'whatsapp_messages', to_status: 'inbound' })], {
      [`whatsapp_messages:${ENTITY}`]: { conversation_id: WA },
      [`unified_conversations:${WA}`]: { id: UNI, client_id: null },
      [`whatsapp_conversations:${WA}`]: { client_id: OTHER },
    }, [])
    await runEventsCycle({ store: f.store, send: okSend, alertDisabled: async () => {}, now })
    expect(f.fanned[0].payload.data).toMatchObject({ conversation_id: UNI, client_id: OTHER })
  })

  it('a service line change says who moved it and how', async () => {
    const f = fakeStore([queued({ event_type: 'supplier.replied', entity_table: 'service_booking_events', from_status: 'requested', to_status: 'accepted' })], {
      [`service_booking_events:${ENTITY}`]: { service_booking_id: LINE, booking_id: OTHER, actor_kind: 'supplier', channel: 'link', note: 'Car is booked for Ahmed' },
      [`booking_supplier_status:${LINE}`]: { supplier_id: OTHER },
    }, [])
    await runEventsCycle({ store: f.store, send: okSend, alertDisabled: async () => {}, now })
    expect(f.fanned[0].payload.data).toEqual({
      service_line_id: LINE, booking_id: OTHER, supplier_id: OTHER, from: 'requested', to: 'accepted', actor: 'supplier', channel: 'link',
    })
    expect(JSON.stringify(f.fanned)).not.toContain('Ahmed')
  })
})

describe('worker cycle', () => {
  const now = () => new Date('2026-12-01T10:00:00Z')
  const okSend = async (): Promise<DeliveryResult> => ({ ok: true, httpStatus: 200, error: null, durationMs: 5 })

  it('builds the envelope from the catalogue: ids and status, nothing read beyond the listed columns', async () => {
    const f = fakeStore([queued({})], { [`clients:${ENTITY}`]: { client_source: 'website', full_name: 'Secret Person', email: 'p@x.com' } }, [])
    const r = await runEventsCycle({ store: f.store, send: okSend, alertDisabled: async () => {}, now })
    expect(r.built).toBe(1)
    expect(f.fanned).toEqual([{
      id: 1, v: 1, payload: {
        id: 'evt_1', type: 'lead.created', schema_version: 1, company_id: CO, occurred_at: '2026-12-01T09:59:00.000Z', sequence: 1,
        data: { client_id: ENTITY, from: null, to: 'lead', lead_source: 'website' },
      },
    }])
    expect(JSON.stringify(f.fanned)).not.toMatch(/Secret Person|p@x\.com/)
  })

  it('every type builds a valid payload from its own tables', async () => {
    const all = EVENT_TYPES.flatMap((type, i) => (EVENT_CATALOGUE[type].tables as readonly string[]).map((table, j) =>
      queued({ id: i * 10 + j + 1, event_type: type, entity_table: table, from_status: 'a', to_status: 'b' })))
    const rows = Object.fromEntries(all.map(q => [`${q.entity_table}:${q.entity_id}`, {
      client_id: OTHER, partner_id: OTHER, itinerary_id: OTHER, quote_id: OTHER, booking_id: OTHER, invoice_id: OTHER,
      client_source: 'email', payment_type: 'deposit', status: 'received',
      // 485
      conversation_id: OTHER, unified_conversation_id: OTHER, service_booking_id: OTHER, actor_kind: 'supplier', channel: 'link',
      supplier_id: OTHER, booking_supplier_status_id: OTHER, category: 'transport', document_type: 'service_order',
      // 490
      assigned_agent_id: OTHER, seat_id: OTHER, department_id: OTHER, linked_type: 'itinerary', linked_id: OTHER, completed_by_agent_id: OTHER, task_id: OTHER,
    }]))
    const total = all.length
    const f = fakeStore(all, rows, [])
    const r = await runEventsCycle({ store: f.store, send: okSend, alertDisabled: async () => {}, now })
    expect({ setAside: f.setAside, errors: r.errors }).toEqual({ setAside: [], errors: [] })
    expect(r.built).toBe(total)
    expect(total).toBe(35)
  })

  it('sets aside an unknown type or a type from the wrong table — never retried', async () => {
    const f = fakeStore([
      queued({ id: 1, event_type: 'lead.deleted' }),
      queued({ id: 2, event_type: 'quote.sent', entity_table: 'clients' }),
    ], {}, [])
    const r = await runEventsCycle({ store: f.store, send: okSend, alertDisabled: async () => {}, now })
    expect(r.setAside).toBe(2)
    expect(f.setAside.map(s => s.id)).toEqual([1, 2])
    expect(f.fanned).toEqual([])
  })

  it('a deleted record still produces its event, from the queue alone', async () => {
    const f = fakeStore([queued({ event_type: 'booking.cancelled', entity_table: 'bookings', from_status: 'confirmed', to_status: 'cancelled' })], {}, [])
    await runEventsCycle({ store: f.store, send: okSend, alertDisabled: async () => {}, now })
    expect(f.fanned[0].payload.data).toEqual({ booking_id: ENTITY, quote_id: null, client_id: null, partner_id: null, itinerary_id: null, from: 'confirmed', to: 'cancelled' })
  })

  it('signs and sends the stored payload byte for byte; success clears it', async () => {
    const secret = newSigningSecret()
    const payload = { id: 'evt_9', type: 'lead.created', data: { client_id: ENTITY } }
    const f = fakeStore([], {}, [claimed({ payload, secret_ciphertext: sealSecret(secret) })])
    const sent: Array<{ url: string; headers: Record<string, string>; body: string }> = []
    const r = await runEventsCycle({
      store: f.store, alertDisabled: async () => {}, now,
      send: async (url, headers, body) => { sent.push({ url, headers, body }); return { ok: true, httpStatus: 204, error: null, durationMs: 3 } },
    })
    expect(r.delivered).toBe(1)
    expect(sent[0].body).toBe(JSON.stringify(payload))
    const v = verifyConciergeSignature({ rawBody: sent[0].body, signatureHeader: sent[0].headers['x-autoura-signature'], timestampHeader: sent[0].headers['x-autoura-timestamp'], secrets: [{ label: 'current', secret }] } as never)
    expect(v.ok).toBe(true)
    expect(f.finished[0]).toMatchObject({ ok: true, httpStatus: 204, dead: false, nextAttemptAt: null })
  })

  it('a failure is scheduled again; the last allowed failure is dead', async () => {
    const fail = async (): Promise<DeliveryResult> => ({ ok: false, httpStatus: 500, error: 'HTTP 500', durationMs: 4 })
    const f = fakeStore([], {}, [
      claimed({ delivery_id: 1, secret_ciphertext: sealSecret('s') }),
      claimed({ delivery_id: 2, attempts: MAX_ATTEMPTS - 1, secret_ciphertext: sealSecret('s') }),
    ])
    const r = await runEventsCycle({ store: f.store, send: fail, alertDisabled: async () => {}, now })
    expect(r.failed).toBe(1)
    expect(r.dead).toBe(1)
    const byId = Object.fromEntries(f.finished.map(x => [x.deliveryId, x]))
    expect(byId[1]).toMatchObject({ ok: false, dead: false, nextAttemptAt: new Date('2026-12-01T10:01:00Z') })
    expect(byId[2]).toMatchObject({ ok: false, dead: true, nextAttemptAt: null })
  })

  it('a receiver failing for a day is switched off once, and its admins are told once', async () => {
    const fail = async (): Promise<DeliveryResult> => ({ ok: false, httpStatus: null, error: 'connect ECONNREFUSED', durationMs: 1 })
    const f = fakeStore([], {}, [1, 2, 3].map(n => claimed({ delivery_id: n, secret_ciphertext: sealSecret('s') })))
    const alerts: unknown[] = []
    const r = await runEventsCycle({ store: f.store, send: fail, alertDisabled: async a => { alerts.push(a) }, now })
    expect(r.disabled).toBe(1)
    expect(f.disabled).toEqual(['sub-1'])
    expect(alerts).toEqual([{ tenantId: CO, subscriptionId: 'sub-1', url: 'https://a.example.com/h', reason: 'nothing delivered for 24 hours' }])
  })

  it('without EVENTS_SECRET_KEY nothing is claimed for delivery and the run says why', async () => {
    const f = fakeStore([], {}, [claimed()])
    process.env.EVENTS_SECRET_KEY = ''
    try {
      const r = await runEventsCycle({ store: f.store, send: okSend, alertDisabled: async () => {}, now })
      expect(r.success).toBe(false)
      expect(r.deliveries).toBe(0)
      expect(r.errors.join()).toMatch(/EVENTS_SECRET_KEY/)
    } finally {
      process.env.EVENTS_SECRET_KEY = 'test-key-for-outbound-events-0123456789'
    }
  })

  it('a full batch asks for another run straight away', async () => {
    const many = Array.from({ length: BUILD_BATCH }, (_, i) => queued({ id: i + 1 }))
    const f = fakeStore(many, {}, [])
    const r = await runEventsCycle({ store: f.store, send: okSend, alertDisabled: async () => {}, now })
    expect(r.more).toBe(true)
  })
})
