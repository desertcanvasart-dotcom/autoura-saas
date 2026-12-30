import { describe, it, expect, vi, beforeEach } from 'vitest'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// ============================================================================
// What a viewer gets from the API. Every table here answers with one invented
// row that holds a cost, a margin, a bank account and a passport number; none
// may appear in what a viewer is sent, and a member must still get them.
// ============================================================================

const h = vi.hoisted(() => ({ role: 'viewer', noCompany: [] as string[], fromServerKey: new Set<string>() }))
const TENANT = 'aaaaaaaa-0000-4000-8000-000000000001'
const SECRET = { supplier_cost: 70001, profit: 70002, margin_percent: 70003, default_margin_percent: 70004, min_margin_percent: 70005,
  cost_eur: 70006, cost_non_eur: 70007, base_rate_eur: 70008, default_commission_rate: 70009, daily_rate: 70010, markup_percent: 70011,
  bank_details: 'SECRET-BANK', passport_number: 'SECRET-PASSPORT', passport_expiry: 'SECRET-EXPIRY', internal_notes: 'SECRET-NOTE', notes: 'SECRET-NOTE' }
const leaks = (text: string) => text.match(/7000\d|7001[01]|SECRET-\w+/g) ?? []

vi.mock('@/lib/supabase-server', () => {
  const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
  const row = () => ({ id: 'row-1', tenant_id: TENANT, name: 'Made-up name', company_name: 'Made-up name', status: 'active', is_active: true, currency: 'EUR', total_cost: 500,
    itinerary_id: 'row-1', booking_id: 'row-1', start_date: day(-1), end_date: day(1), created_at: new Date().toISOString(), default_currency: 'EUR', timezone: 'UTC',
    languages: [], attractions: [], attraction_name: 'Made-up sight', alias: 'a', canonical: 'b', covered_attractions: [], package_name: 'Made-up', guide_name: 'Made-up name', client_name: 'Made-up client', itineraries: { client_name: 'Made-up client', status: 'sent' }, ...SECRET })
  /** Only the columns asked for, as the database answers. */
  const picked = (cols: string) => {
    let flat = cols
    while (/\([^()]*\)/.test(flat)) flat = flat.replace(/\([^()]*\)/g, '')
    const names = flat.split(',').map(c => c.trim().split(':')[0].split('!')[0].trim())
    return names.includes('*') ? row() : Object.fromEntries(Object.entries(row()).filter(([k]) => names.includes(k)))
  }
  const client = (serverKey: boolean) => ({
    from(table: string) {
      let one = false, cols = '*', company = false, wrote = false
      const q: unknown = new Proxy({}, { get(_t, k: string) {
        if (k === 'then') return (ok: (v: unknown) => unknown) => {
          if (serverKey) { h.fromServerKey.add(table); if (!company && !wrote) h.noCompany.push(table) }
          return Promise.resolve({ data: one ? picked(cols) : [picked(cols)], error: null, count: 1 }).then(ok)
        }
        return (...a: unknown[]) => {
          if (k === 'single' || k === 'maybeSingle') one = true
          if (k === 'select' && typeof a[0] === 'string') cols = a[0]
          if (k === 'eq' && a[1] === TENANT) company = true
          if (['insert', 'update', 'upsert', 'delete'].includes(k)) wrote = true
          return q
        }
      } })
      return q
    },
    rpc: () => Promise.resolve({ data: [], error: null }),
  })
  const signedIn = () => ({ error: null, status: 200, supabase: client(false), tenant_id: TENANT, user: { id: 'user-1', email: 'v@example.test' }, role: h.role })
  return { requireAuth: async () => signedIn(), createAdminClient: () => client(true), adminDb: () => client(true), createAuthenticatedClient: async () => client(false) }
})
vi.mock('next/server', async orig => ({ ...(await orig<object>()), after: () => undefined }))

beforeEach(() => { h.role = 'viewer'; h.noCompany = []; h.fromServerKey.clear() })

type Handler = (req: unknown, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>
async function call(route: string, method = 'GET', query = '') {
  const { NextRequest } = await import('next/server')
  const mod = await import(/* @vite-ignore */ `${process.cwd()}/app/api/${route}/route.ts`) as Record<string, Handler>
  const req = new NextRequest(`http://localhost/api/x${query}`, method === 'POST' ? { method, body: '{}' } : {})
  const res = await mod[method](req, { params: Promise.resolve({ id: 'row-1', type: 'b2c', contractId: 'row-1', spendId: 'row-1' }) })
  return { status: res.status, text: await res.text() }
}

describe('the pages a viewer opens still load, without the figures', () => {
  const PAGES: Array<[string, string?]> = [
    ['dashboard'], ['analytics'], ['itineraries'], ['itinerary-resources'], ['guides'], ['guides', '?with_stats=true'],
    ['resources/vehicles'], ['service-bookings/coverage'], ['trip-events/today'], ['day-blocks'], ['onboarding/status'], ['me/company'], ['badges'], ['trip-plans/[id]'],
  ]
  it.each(PAGES)('%s %s', async (route, query = '') => {
    const { status, text } = await call(route, 'GET', query)
    expect(status).toBe(200)
    // The notes on a standard day or a plan are written for the client.
    expect(leaks(text).filter(x => !(/^(day-blocks|trip-plans)/.test(route) && x === 'SECRET-NOTE'))).toEqual([])
    // The server's key skips the row rules, so each read names the company.
    expect(h.noCompany).toEqual([])
  })
  it('the trip, guide and assignment lists still name what they show', async () => {
    expect(JSON.parse((await call('itineraries')).text).data[0]).toMatchObject({ id: 'row-1', client_name: 'Made-up client', total_cost: 500 })
    expect(JSON.parse((await call('guides')).text).data[0]).toMatchObject({ id: 'row-1', name: 'Made-up name' })
    expect(JSON.parse((await call('itinerary-resources')).text).data[0]).toMatchObject({ itinerary_id: 'row-1' })
    expect(JSON.parse((await call('me/company')).text).data).toMatchObject({ company_name: 'Made-up name', default_currency: 'EUR' })
  })
  it('a member still gets the whole trip, on their own login', async () => {
    h.role = 'member'
    expect(JSON.parse((await call('itineraries')).text).data[0]).toMatchObject({ supplier_cost: 70001, margin_percent: 70003 })
    expect(JSON.parse((await call('itinerary-resources')).text).data[0]).toMatchObject({ cost_eur: 70006 })
    expect(h.fromServerKey.size).toBe(0)
  })
})

describe('travellers', () => {
  it.each(['bookings/[id]', 'bookings/[id]/passengers'])('%s: names for a viewer, passports for staff', async route => {
    const travellers = async () => {
      const { data } = JSON.parse((await call(route)).text)
      return JSON.stringify(data.passengers ?? data)
    }
    expect(await travellers()).toContain('row-1')
    expect(await travellers()).not.toMatch(/SECRET-PASSPORT|SECRET-EXPIRY/)
    h.role = 'member'
    expect(await travellers()).toContain('SECRET-PASSPORT')
  })
})

describe('messages and notes', () => {
  it('the dashboard says how many need a reply, not who or what', async () => {
    const inbox = async () => JSON.parse((await call('dashboard')).text).inbox
    expect(await inbox()).toEqual({ count: 1, items: [] })
    h.role = 'member'
    expect((await inbox()).items).toHaveLength(1)
  })
  it.each(['bookings', 'bookings/[id]'])('%s: no notes for a viewer, notes for staff', async route => {
    expect((await call(route)).text).not.toContain('SECRET-NOTE')
    h.role = 'member'
    expect((await call(route)).text).toContain('SECRET-NOTE')
  })
})

describe('refused to a viewer, not to staff', () => {
  const CLOSED: Array<[string, string?]> = [
    ['supplier-rates'], ['cruises'], ['cruises/[id]'], ['guides/[id]'], ['resources/attractions'], ['resources/attractions/[id]'],
    ['resources/transportation'], ['resources/transportation/[id]'], ['suppliers/[id]/contracts/[contractId]'], ['supplier-claims'],
    ['partners'], ['partners/[id]/template-data'], ['quotes/b2c'], ['quotes/b2c/[id]/generate-pdf'], ['quotes/[type]/[id]/trip-writing'],
    ['bookings/[id]/extras'], ['bookings/[id]/extras/catalog'], ['bookings/[id]/rooming'], ['bookings/[id]/suppliers'],
    ['itineraries/[id]/generate-documents'], ['tasks/[id]/rate-requests'], ['tasks/[id]/run'], ['trip-cash/spends/[spendId]/receipt'],
    ['whatsapp/media/[id]'], ['email/attachments'],
    // Emails, chats and notes (571). The rest of the inbox reads with the viewer's own login, which 571 closes.
    ['gmail/emails'], ['gmail/attachments'], ['gmail/labels'], ['email/conversations'], ['email/messages'], ['email/contacts'], ['leads'], ['clients'],
    ['clients/past'], ['bookings/for-chat'], ['copilot/threads'], ['copilot/threads/[id]'], ['itineraries/[id]/messages'],
    ['whatsapp/activity'], ['whatsapp/conversations/[id]/follow-up'], ['ai/suggest-reply'], ['ai/suggest-email-reply'], ['rate-requests/[id]/reply'],
    ['whatsapp/messages', 'POST'], ['whatsapp/conversations', 'POST'], ['itineraries/[id]/messages', 'POST'], ['copilot/drafts/[id]/send', 'POST'],
    ['email/polish', 'POST'], ['whatsapp/polish', 'POST'], ['pricing-grid/parse', 'POST'], ['whatsapp/send-quote', 'POST'],
  ]
  it.each(CLOSED)('%s', async (route, method = 'GET') => {
    const { status, text } = await call(route, method)
    expect(status).toBe(403)
    expect(leaks(text)).toEqual([])
    h.role = 'member'
    const staff = await call(route, method).catch(() => ({ status: 500 }))
    expect(staff.status).not.toBe(403)
  })
})

describe('a new route cannot forget', () => {
  // Reads with the server's key and no role check, each read by hand: what
  // they send has no supplier cost, margin or passport in it.
  const REVIEWED = new Set(`
    account/company analytics/past-clients bookings bookings/for-chat bookings/[id]/flights bookings/[id]/payments
    bookings/[id]/portal-link bookings/[id]/review-request capacity/default clients/past cruises/assignable
    email/links email/own-addresses email/templates exchange-rates/refresh gmail/attachments gmail/emails gmail/labels gmail/poll invitations/verify
    itineraries/[id]/hotel-names itineraries/[id]/map-pins itineraries/[id]/share me/companies notifications
    profiles/[id] quotes/[type]/[id]/page-link quotes/b2c/[id]/language settings/pricing-tier
    settings/whatsapp-connection suppliers/network-profiles whatsapp/messages whatsapp/status whatsapp/status-callback`.trim().split(/\s+/))
  const ELSEWHERE = /^(super-admin|cron|webhooks|integrations|portal|q|p|staff|supplier-auth|supplier-account|supplier-page|traveller|auth|v1|publish|version|health|contact|share|cash|stop|reply)[^/]*\//

  it('every GET that uses the server’s key asks the role, or is on the reviewed list', () => {
    const files = execSync("git ls-files -co --exclude-standard 'app/api/**/route.ts'").toString().trim().split('\n')
    const unchecked: string[] = []
    for (const f of files) {
      const route = f.replace('app/api/', '').replace('/route.ts', '')
      if (ELSEWHERE.test(`${route}/`)) continue
      const src = readFileSync(f, 'utf8')
      const get = src.split(/\n(?=export (?:async function|const) (?:GET|POST|PUT|PATCH|DELETE)\b)/).find(s => /^export (async function|const) GET\b/.test(s))
      if (!get) continue
      const head = src.split(/\nexport (?:async function|const) (?:GET|POST|PUT|PATCH|DELETE)\b/)[0]
      if (!/createAdminClient\(|adminDb\(|extrasAdmin\(|SERVICE_ROLE/.test(head + get)) continue
      const asks = /costsDenied\(|messagesDenied\(|gateRole\(|roleDenied\(|roleAllows\(|salesContext\(|approvalSession\(|canManage\(|pageReader\(|isViewer\(|_ROLES\.includes|ROLE_RANK|'owner'[^\]]*\]\.includes/
      if (!asks.test(get) && !REVIEWED.has(route)) unchecked.push(route)
    }
    expect(unchecked).toEqual([])
  })
})
