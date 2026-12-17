import { beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync, globSync, readFileSync } from 'node:fs'

// Every email a button sends can be seen first: PUT answers with the email
// POST sends, and sends, records and counts nothing (lib/email/email-preview).

type Row = Record<string, unknown>
const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown> | Record<string, unknown>[]>,
  writes: [] as string[], mails: [] as Array<Record<string, unknown>>, guards: 0, role: 'manager',
}))
const db = {
  from: (table: string) => {
    const rows = () => { const r = h.rows[table]; return Array.isArray(r) ? r : r ? [r] : [] }
    const q: Record<string, unknown> = {}
    for (const k of ['select', 'eq', 'neq', 'in', 'is', 'not', 'gt', 'gte', 'lte', 'or', 'order', 'limit', 'ilike']) q[k] = () => q
    for (const k of ['insert', 'update', 'upsert', 'delete']) q[k] = () => { h.writes.push(`${k} ${table}`); return q }
    q.single = q.maybeSingle = async () => ({ data: rows()[0] ?? null, error: null })
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows(), error: null }).then(ok)
    return q
  },
}
vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({ error: null, tenant_id: 't', role: h.role, supabase: db, user: { id: 'u', email: 'me@example.com' } }),
  createAdminClient: () => db, adminDb: () => db, createAuthenticatedClient: async () => db,
}))
vi.mock('@/lib/send-guard', () => ({ sendGuard: async () => { h.guards++; return null } }))
vi.mock('@/lib/email-send', () => ({ sendMail: async (m: Row) => { h.mails.push(m); return { success: true, messageId: 'x' } } }))
vi.mock('@/lib/email', () => ({ sendSystemEmail: async (m: Row) => { h.mails.push(m); return { sent: true } } }))
vi.mock('@/lib/gmail', () => ({
  refreshAccessToken: async () => ({ access_token: 'a' }),
  getGmailClient: () => ({ users: { messages: { send: async (m: { requestBody: { raw: string } }) => { h.mails.push({ raw: Buffer.from(m.requestBody.raw, 'base64url').toString() }); return { data: { id: 'g' } } } } } }),
}))
vi.mock('@/lib/email-suppression', () => ({ suppressedAmong: async () => new Set() }))
vi.mock('@/lib/customer-page/host-check', () => ({ customerLinkBaseFor: async (_d: unknown, _t: string, base: string) => base }))
vi.mock('@/lib/bookings/service-booking-events', () => ({ recordServiceBookingEvent: async () => { h.writes.push('event'); return { ok: true } } }))

const req = (method: string, body: unknown) => new Request('http://localhost/x', { method, body: JSON.stringify(body) }) as never
const ctx = (p: Row = { id: '1' }) => ({ params: Promise.resolve(p) }) as never
const tenant = { company_name: 'Nile & Co', contact_email: 'office@example.com' }
const invoice = (n: number, due: string) => ({ id: `i${n}`, tenant_id: 't', invoice_number: `INV-${n}`, client_name: 'Ana', client_email: `c${n}@example.com`, status: 'sent', due_date: due, balance_due: 100, total_amount: 200, currency: 'EUR', tenant })
const line = { id: 'l', status: 'pending', supplier_id: null, supplier_name: 'Ahmed', supplier_type: 'transportation', service_description: 'Airport pickup', service_date: '2030-01-05', contact_email: 'ahmed@example.com', booking_id: '1' }

type Case = { name: string; route: () => Promise<Record<string, unknown>>; params?: Row; body?: Row; sendBody?: Row; rows: typeof h.rows; to: string; files?: string[] }
const cases: Case[] = [
  {
    name: 'booking confirmation', route: () => import('@/app/api/bookings/[id]/send-confirmation/route'), body: { send_via: 'email' }, to: 'ana@example.com',
    rows: { tenants: tenant, bookings: { booking_number: 'BK-1', quote_type: 'b2c', trip_name: 'Nile', start_date: '2030-01-05', end_date: '2030-01-09', num_travelers: 2, currency: 'EUR', total_amount: 100, total_paid: 0, balance_due: 100, clients: { full_name: 'Ana', email: 'ana@example.com' } } },
  },
  {
    name: 'day details', route: () => import('@/app/api/bookings/[id]/client-day-message/route'), body: { date: '2030-01-05', channel: 'email' }, to: 'ana@example.com',
    rows: { tenants: tenant, booking_supplier_status: [line], bookings: { itinerary_id: null, client_id: 'c' }, clients: { first_name: 'Ana', email: 'ana@example.com' } },
  },
  {
    name: 'supplier told it is not needed', route: () => import('@/app/api/bookings/[id]/suppliers/[lineId]/request/route'), params: { id: '1', lineId: 'l' }, body: { channel: 'email', notice: 'cancelled' }, to: 'ahmed@example.com',
    rows: { tenants: tenant, booking_supplier_status: { ...line, status: 'cancelled', requested_at: '2029-01-01' } },
  },
  {
    name: 'payment reminder', route: () => import('@/app/api/invoices/[id]/reminder/route'), to: 'c1@example.com',
    rows: { invoices: invoice(1, '2026-01-01') },
  },
  {
    name: 'rate request reminder', route: () => import('@/app/api/rate-requests/[id]/remind/route'), to: 'hotel@example.com',
    rows: { tenants: tenant, rate_requests: { id: '1', status: 'sent', recipient_email: 'hotel@example.com', subject: 'Rates RR-1', body: 'Please quote' } },
  },
  {
    name: 'trip plan', route: () => import('@/app/api/trip-plans/[id]/send/route'), body: { channel: 'email', parts: 'page', to: 'ana@example.com', note: 'See below' }, to: 'ana@example.com',
    rows: { tenants: tenant, trip_plan_sends: { id: 's' }, trip_plans: { id: '1', kind: 'plan', name: 'Nile', status: 'draft', client_name: 'Ana', start_date: null, adults: 2, child_ages: [], hotel_level: null, days: [{ title: 'Arrival', city: 'Cairo' }], options: [], option_label: null } },
  },
  {
    name: 'supplier voucher', route: () => import('@/app/api/send-supplier-document/route'), body: { documentId: 'd', documentType: 'Hotel Voucher' }, sendBody: { pdfBase64: 'JVBERi0=' }, to: 'hotel@example.com', files: ['V-1_Nile_Hotel.pdf'],
    rows: { tenants: tenant, gmail_tokens: { access_token: 'a', refresh_token: 'r' }, supplier_documents: { id: 'd', document_number: 'V-1', supplier_name: 'Nile Hotel', supplier_contact_email: 'hotel@example.com', client_name: 'Ana' } },
  },
]

beforeEach(() => {
  Object.assign(h, { rows: {}, writes: [], mails: [], guards: 0, role: 'manager' })
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://app.test')
  vi.stubEnv('RESEND_FROM_EMAIL', 'app@example.com')
})

/** A page link is new for each sending, so its token differs. */
const same = (html: unknown) => String(html).replace(/\/p\/[\w-]+/g, '/p/x')

describe.each(cases)('$name', c => {
  it('is shown first as it is then sent, and showing it does nothing', async () => {
    h.rows = c.rows
    const r = await c.route() as { PUT: (a: never, b: never) => Promise<Response>; POST: (a: never, b: never) => Promise<Response> }
    const shown = await r.PUT(req('PUT', c.body ?? {}), ctx(c.params))
    const json = await shown.json()
    expect(json.error).toBeUndefined()
    const [email] = json.preview
    expect(email.to).toBe(c.to)
    expect(email.subject && email.html).toBeTruthy()
    expect(email.attachments ?? []).toEqual(c.files ?? [])
    expect({ mails: h.mails, writes: h.writes, guards: h.guards }).toEqual({ mails: [], writes: [], guards: 0 })

    const sent = await r.POST(req('POST', { ...c.body, ...c.sendBody }), ctx(c.params))
    expect((await sent.json()).success).toBe(true)
    expect(h.mails).toHaveLength(1)
    const mail = h.mails[0]
    if (mail.raw) {
      expect(mail.raw).toContain(`To: ${email.to}`)
      expect(mail.raw).toContain(Buffer.from(email.html).toString('base64'))
      expect(mail.raw).toContain(c.files![0])
    } else {
      expect(mail).toMatchObject({ to: email.to, subject: email.subject })
      expect(same(mail.html)).toBe(same(email.html))
    }
  })

  it('a viewer sees no preview', async () => {
    h.rows = c.rows
    h.role = 'viewer'
    const r = await c.route() as { PUT: (a: never, b: never) => Promise<Response> }
    expect((await r.PUT(req('PUT', c.body ?? {}), ctx(c.params))).status).toBe(403)
  })
})

describe('several payment reminders', () => {
  it('each customer gets their own email in the preview, the same as is then sent', async () => {
    h.rows = { tenants: { timezone: 'Africa/Cairo' }, invoices: [invoice(1, '2026-01-01'), invoice(2, '2026-02-01'), { ...invoice(3, '2026-02-01'), due_date: null }] }
    const r = await import('@/app/api/invoices/reminders/route')
    const { preview } = await (await r.PUT(req('PUT', { invoiceIds: ['i1', 'i2', 'i3'] }))).json()
    expect(preview.map((p: Row) => p.to)).toEqual(['c1@example.com', 'c2@example.com'])
    expect([h.mails, h.writes]).toEqual([[], []])
    await r.POST(req('POST', { invoiceIds: ['i1', 'i2', 'i3'] }))
    expect(h.mails.map(m => [m.to, m.subject, m.html])).toEqual(preview.map((p: Row) => [p.to, p.subject, p.html]))
  })
})

describe('the buttons', () => {
  const read = (f: string) => readFileSync(f, 'utf8')
  it('each one that opens a preview asks a route that has one', () => {
    const files = [...globSync('app/**/*.tsx'), ...globSync('components/**/*.tsx')].filter(f => read(f).includes('previewBeforeSend('))
    expect(files.length).toBeGreaterThanOrEqual(10)
    for (const route of ['send-email', 'send-supplier-document', 'quotes/[type]/[id]/send', 'bookings/[id]/send-confirmation', 'bookings/[id]/client-day-message', 'bookings/[id]/suppliers/[lineId]/request', 'invoices/[id]/reminder', 'invoices/reminders', 'rate-requests/[id]/remind', 'trip-plans/[id]/send']) {
      const f = `app/api/${route}/route.ts`
      expect(existsSync(f), f).toBe(true)
      expect(read(f), f).toContain('export async function PUT(')
    }
  })
  it('a second click while the first is open does nothing; a refusal is said in the route’s words', async () => {
    const opened = vi.fn()
    let press: (send: boolean) => void = () => {}
    vi.doMock('@/components/inbox/AppEmailPreview', () => ({ openAppEmails: (emails: unknown, label: unknown) => { opened(emails, label); return new Promise(r => { press = r }) } }))
    const { previewBeforeSend } = await import('@/lib/email/show-preview')
    const answer = vi.fn(async (_u: string, _o: RequestInit) => Response.json({ success: true, preview: [{ to: 'a' }, { to: 'b' }] }))
    vi.stubGlobal('fetch', answer)
    const first = previewBeforeSend('/api/x', {}, n => `Send ${n}`)
    expect(await previewBeforeSend('/api/x')).toBe(false)
    await vi.waitFor(() => expect(opened).toHaveBeenCalledWith(expect.anything(), 'Send 2'))
    press(true)
    expect(await first).toBe(true)
    expect(answer).toHaveBeenCalledTimes(1)
    expect(answer.mock.calls[0][1].method).toBe('PUT')
    vi.stubGlobal('fetch', async () => Response.json({ success: false, error: 'No email address' }, { status: 409 }))
    await expect(previewBeforeSend('/api/x')).rejects.toThrow('No email address')
    vi.unstubAllGlobals()
  })
})
