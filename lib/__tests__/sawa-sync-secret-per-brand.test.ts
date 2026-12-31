// Sawa sync: the company comes from the secret (conversational CRM, phase 0b).
//
// Before: POST /api/webhooks/departures and GET /api/integrations/capacity
// checked one secret (SAWA_SYNC_SECRET) and then took the company from the
// `brand` named in the request. Whoever held the secret could write departures
// into, or read the closed dates of, any mapped company. Now the company is
// the one whose own secret verified the request (the website_webhook_secrets
// of migration 551); the old secret is accepted only while it is still set.
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest'
import fs from 'fs'
import path from 'path'
import { buildSignatureHeader } from '@/lib/concierge-webhook-auth'

const root = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8')

const TENANT_A = '11111111-1111-1111-1111-111111111111'
const TENANT_B = '22222222-2222-2222-2222-222222222222'
const ADMIN = '99999999-9999-9999-9999-999999999999'
const OLD_SYNC = 'old-sync-secret-for-tests-only'
const OLD_SYNC_PREVIOUS = 'older-sync-secret-for-tests-only'
const WEBSITE_SHARED = 'website-shared-secret-for-tests-only'
const NOW = 1_800_000_000

// ---------- a small in-memory stand-in for the tables ----------
type Row = Record<string, any>
function fakeDb(seed: { mappings: Row[]; capacity?: Row[] }) {
  const tables: Record<string, Row[]> = {
    concierge_brand_mappings: seed.mappings.map(r => ({ active: true, ...r })),
    website_webhook_secrets: [],
    operator_capacity: (seed.capacity ?? []).map(r => ({ ...r })),
  }
  const from = (table: string) => {
    const filters: Array<(r: Row) => boolean> = []
    let op: 'select' | 'update' | 'insert' = 'select'
    let patch: Row = {}
    const run = () => {
      const rows = tables[table] ?? []
      if (op === 'insert') { rows.push({ ...patch }); tables[table] = rows; return { data: [patch], error: null } }
      const hit = rows.filter(r => filters.every(f => f(r)))
      if (op === 'update') hit.forEach(r => Object.assign(r, patch))
      return { data: hit.map(r => ({ ...r })), error: null }
    }
    const self: any = {
      select: () => self,
      eq: (c: string, v: unknown) => { filters.push(r => r[c] === v); return self },
      in: (c: string, v: unknown[]) => { filters.push(r => v.includes(r[c])); return self },
      gte: (c: string, v: string) => { filters.push(r => r[c] >= v); return self },
      lte: (c: string, v: string) => { filters.push(r => r[c] <= v); return self },
      update: (p: Row) => { op = 'update'; patch = p; return self },
      insert: (p: Row) => { op = 'insert'; patch = p; return self },
      maybeSingle: async () => { const r = run(); return { data: r.data?.[0] ?? null, error: r.error } },
      then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, bad),
    }
    return self
  }
  return { from, tables }
}

const state = vi.hoisted(() => ({ db: null as any, stored: [] as Array<{ tenantId: string; externalId: string }> }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ from: (t: string) => state.db.from(t) }),
}))
vi.mock('@/lib/departure-mirror', async (orig) => ({
  ...(await orig<typeof import('@/lib/departure-mirror')>()),
  upsertMirroredDeparture: vi.fn(async (_db: unknown, tenantId: string, payload: any) => {
    state.stored.push({ tenantId, externalId: String(payload.departure.externalId) })
    return { outcome: 'created', departureId: 'dep-1' }
  }),
}))

const sign = (secret: string, body: string, t = NOW) => buildSignatureHeader(secret, t, body)
const departure = (brand?: string) => JSON.stringify({
  ...(brand ? { brand } : {}),
  departure: { externalId: 'X-1', route: 'Cairo to Luxor', date: '2027-03-01', status: 'open' },
})

const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10)

let websiteAuth: typeof import('@/lib/website-webhook-auth')
let sync: typeof import('@/lib/sawa-sync-auth')
const savedEnv = { ...process.env }

function setOldSecrets(on: boolean) {
  if (on) {
    process.env.SAWA_SYNC_SECRET = OLD_SYNC
    process.env.SAWA_SYNC_SECRET_PREVIOUS = OLD_SYNC_PREVIOUS
  } else {
    delete process.env.SAWA_SYNC_SECRET
    delete process.env.SAWA_SYNC_SECRET_PREVIOUS
  }
}

beforeAll(async () => {
  process.env.EVENTS_SECRET_KEY = 'a-test-key-of-enough-length-000'
  process.env.CONCIERGE_WEBHOOK_SECRET = WEBSITE_SHARED
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://db.test'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test'
  websiteAuth = await import('@/lib/website-webhook-auth')
  sync = await import('@/lib/sawa-sync-auth')
})
afterAll(() => { process.env = savedEnv })

/** Two mapped brands, each with its own secret; each company has closed dates. */
async function twoBrands() {
  const db = fakeDb({
    mappings: [{ brand_key: 'alpha', tenant_id: TENANT_A }, { brand_key: 'beta', tenant_id: TENANT_B }],
    capacity: [
      { tenant_id: TENANT_A, date: day(3), status: 'blackout' },
      { tenant_id: TENANT_B, date: day(5), status: 'blackout' },
      { tenant_id: TENANT_B, date: day(6), status: 'limited' },
    ],
  })
  const a = await websiteAuth.issueBrandSecret(db, { brandKey: 'alpha', actorId: ADMIN })
  const b = await websiteAuth.issueBrandSecret(db, { brandKey: 'beta', actorId: ADMIN })
  if (!a.ok || !b.ok) throw new Error('setup')
  return { db, aSecret: a.secret, bSecret: b.secret }
}

beforeEach(() => {
  setOldSecrets(true)
  state.stored = []
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('a signed sync request: whose is it?', () => {
  const verify = (db: any, secret: string, body: string) =>
    sync.verifySawaSyncSignature(db, { rawBody: body, signatureHeader: sign(secret, body), nowSeconds: NOW })

  it('signed with alpha\'s own secret: alpha\'s, whatever it names', async () => {
    const { db, aSecret } = await twoBrands()
    const v = await verify(db, aSecret, departure('alpha'))
    expect(v).toMatchObject({ ok: true, via: 'brand', brandKey: 'alpha', secretUsed: 'brand:current' })
    if (!v.ok) throw new Error('unreachable')
    expect(await sync.companyForSync(db, v, 'alpha')).toEqual({ ok: true, tenantId: TENANT_A, brandKey: 'alpha' })
    expect(await sync.companyForSync(db, v, ' ALPHA ')).toMatchObject({ ok: true, tenantId: TENANT_A })
    expect(await sync.companyForSync(db, v, undefined)).toMatchObject({ ok: true, tenantId: TENANT_A })
    expect(await sync.companyForSync(db, v, 'beta')).toMatchObject({ ok: false, status: 403, code: 'brand_mismatch' })
  })

  it('the old sync secret still verifies during the changeover, and says so', async () => {
    const { db } = await twoBrands()
    const cur = await verify(db, OLD_SYNC, departure('beta'))
    expect(cur).toMatchObject({ ok: true, via: 'sync', brandKey: null, secretUsed: 'sync:current' })
    expect(await verify(db, OLD_SYNC_PREVIOUS, departure('beta'))).toMatchObject({ ok: true, secretUsed: 'sync:previous' })
    if (!cur.ok) throw new Error('unreachable')
    // As before: the brand the request names, which must be mapped and active.
    expect(await sync.companyForSync(db, cur, 'beta')).toEqual({ ok: true, tenantId: TENANT_B, brandKey: 'beta' })
    expect(await sync.companyForSync(db, cur, '')).toMatchObject({ ok: false, status: 400, code: 'brand_required' })
    expect(await sync.companyForSync(db, cur, 'nobody')).toMatchObject({ ok: false, status: 422, code: 'unknown_brand' })
  })

  it('a brand that already refuses the website shared secret still syncs on the old sync secret', async () => {
    // Production today: every brand has retired the website shared secret.
    // That switch must not cut the sync off the moment this is deployed.
    const { db } = await twoBrands()
    await websiteAuth.setSharedSecretAllowed(db, { brandKey: 'beta', allowed: false })
    const v = await verify(db, OLD_SYNC, departure('beta'))
    if (!v.ok) throw new Error('should verify')
    expect(await sync.companyForSync(db, v, 'beta')).toMatchObject({ ok: true, tenantId: TENANT_B })
  })

  it('once the old sync secret is removed from the server it is refused — the gap this closes', async () => {
    const { db, aSecret } = await twoBrands()
    setOldSecrets(false)
    expect(await verify(db, OLD_SYNC, departure('beta'))).toMatchObject({ ok: false, code: 'signature_mismatch' })
    expect(await verify(db, aSecret, departure('alpha'))).toMatchObject({ ok: true, brandKey: 'alpha' })
  })

  it('the website webhooks\' shared secret never verifies a sync request', async () => {
    const { db } = await twoBrands()
    expect(await verify(db, WEBSITE_SHARED, departure('alpha'))).toMatchObject({ ok: false, code: 'signature_mismatch' })
  })

  it('an inactive brand is refused even with its own secret', async () => {
    const { db, aSecret } = await twoBrands()
    db.tables.concierge_brand_mappings.find((r: Row) => r.brand_key === 'alpha')!.active = false
    const v = await verify(db, aSecret, departure('alpha'))
    if (!v.ok) throw new Error('should verify')
    expect(await sync.companyForSync(db, v, 'alpha')).toMatchObject({ ok: false, status: 422, code: 'unknown_brand' })
  })

  it('a wrong secret and a tampered body are refused', async () => {
    const { db, aSecret } = await twoBrands()
    expect(await verify(db, 'not-a-secret', departure('alpha'))).toMatchObject({ ok: false, code: 'signature_mismatch' })
    const body = departure('alpha')
    expect(await sync.verifySawaSyncSignature(db, { rawBody: body + ' ', signatureHeader: sign(aSecret, body), nowSeconds: NOW }))
      .toMatchObject({ ok: false, code: 'signature_mismatch' })
  })
})

describe('the capacity feed\'s header secret: whose is it?', () => {
  it('a brand\'s own secret, the old sync secret, or nobody\'s', async () => {
    const { db, aSecret, bSecret } = await twoBrands()
    expect(await sync.verifySawaSyncHeader(db, aSecret)).toMatchObject({ via: 'brand', brandKey: 'alpha', secretUsed: 'brand:current' })
    expect(await sync.verifySawaSyncHeader(db, bSecret)).toMatchObject({ via: 'brand', brandKey: 'beta' })
    expect(await sync.verifySawaSyncHeader(db, OLD_SYNC)).toMatchObject({ via: 'sync', secretUsed: 'sync:current' })
    expect(await sync.verifySawaSyncHeader(db, OLD_SYNC_PREVIOUS)).toMatchObject({ via: 'sync', secretUsed: 'sync:previous' })
    expect(await sync.verifySawaSyncHeader(db, 'not-a-secret')).toBeNull()
    expect(await sync.verifySawaSyncHeader(db, WEBSITE_SHARED)).toBeNull()
    expect(await sync.verifySawaSyncHeader(db, '')).toBeNull()
    expect(await sync.verifySawaSyncHeader(db, null)).toBeNull()
  })

  it('after a rotation the secret before it works for 24 hours, then stops', async () => {
    const { db, aSecret } = await twoBrands()
    const at = new Date('2027-01-01T00:00:00Z')
    const next = await websiteAuth.issueBrandSecret(db, { brandKey: 'alpha', actorId: ADMIN, now: at })
    if (!next.ok) throw new Error('setup')
    const in23h = new Date(at.getTime() + 23 * 3600_000)
    const in25h = new Date(at.getTime() + 25 * 3600_000)
    expect(await sync.verifySawaSyncHeader(db, next.secret, in23h)).toMatchObject({ brandKey: 'alpha', secretUsed: 'brand:current' })
    expect(await sync.verifySawaSyncHeader(db, aSecret, in23h)).toMatchObject({ brandKey: 'alpha', secretUsed: 'brand:previous' })
    expect(await sync.verifySawaSyncHeader(db, aSecret, in25h)).toBeNull()
  })

  it('if the encryption key is lost, brand secrets stop matching and nothing is accepted in their place', async () => {
    const { db, aSecret } = await twoBrands()
    const key = process.env.EVENTS_SECRET_KEY
    delete process.env.EVENTS_SECRET_KEY
    try {
      expect(await sync.verifySawaSyncHeader(db, aSecret)).toBeNull()
    } finally {
      process.env.EVENTS_SECRET_KEY = key
    }
  })
})

describe('POST /api/webhooks/departures', () => {
  let POST: (req: any) => Promise<Response>
  let secrets: { a: string; b: string }
  const call = (secret: string | null, brand?: string) => {
    const raw = departure(brand)
    const t = Math.floor(Date.now() / 1000)
    return POST(new Request('https://app.test/api/webhooks/departures', {
      method: 'POST', body: raw,
      headers: secret ? { 'x-autoura-signature': sign(secret, raw, t), 'x-autoura-timestamp': String(t) } : {},
    }))
  }

  beforeAll(async () => {
    ;({ POST } = await import('@/app/api/webhooks/departures/route'))
  })
  beforeEach(async () => {
    const made = await twoBrands()
    state.db = made.db
    secrets = { a: made.aSecret, b: made.bSecret }
  })

  it('stores alpha\'s departure in alpha\'s company and logs the kind of secret, not its value', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const res = await call(secrets.a, 'alpha')
    expect(res.status).toBe(200)
    expect(state.stored).toEqual([{ tenantId: TENANT_A, externalId: 'X-1' }])
    const logged = JSON.stringify(log.mock.calls)
    expect(logged).toContain('brand:current')
    expect(logged).not.toContain(secrets.a)
    expect(state.db.tables.website_webhook_secrets.find((r: Row) => r.brand_key === 'alpha').last_own_used_at).toBeTruthy()
  })

  it('alpha\'s secret cannot write into beta\'s company by naming beta', async () => {
    const res = await call(secrets.a, 'beta')
    expect(res.status).toBe(403)
    expect((await res.json()).code).toBe('brand_mismatch')
    expect(state.stored).toEqual([])
  })

  it('the old sync secret keeps working during the changeover, logged as the old one', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const res = await call(OLD_SYNC, 'beta')
    expect(res.status).toBe(200)
    expect(state.stored).toEqual([{ tenantId: TENANT_B, externalId: 'X-1' }])
    const logged = JSON.stringify(log.mock.calls)
    expect(logged).toContain('sync:current')
    expect(logged).not.toContain(OLD_SYNC)
  })

  it('once the old sync secret is removed it writes into no company', async () => {
    setOldSecrets(false)
    for (const brand of ['alpha', 'beta']) {
      const res = await call(OLD_SYNC, brand)
      expect(res.status).toBe(401)
    }
    expect(state.stored).toEqual([])
    expect((await call(secrets.b, 'beta')).status).toBe(200)
    expect(state.stored).toEqual([{ tenantId: TENANT_B, externalId: 'X-1' }])
  })

  it('an unsigned request and an unknown brand are refused', async () => {
    expect((await call(null, 'alpha')).status).toBe(401)
    const res = await call(OLD_SYNC, 'nobody')
    expect(res.status).toBe(422)
    expect((await res.json()).code).toBe('unknown_brand')
    expect(state.stored).toEqual([])
  })
})

describe('GET /api/integrations/capacity', () => {
  let GET: (req: any) => Promise<Response>
  let secrets: { a: string; b: string }
  const call = (secret: string | null, brand?: string) =>
    GET(new Request(`https://app.test/api/integrations/capacity?days=30${brand ? `&brand=${brand}` : ''}`, {
      headers: secret ? { 'x-sync-secret': secret } : {},
    }))

  beforeAll(async () => {
    ;({ GET } = await import('@/app/api/integrations/capacity/route'))
  })
  beforeEach(async () => {
    const made = await twoBrands()
    state.db = made.db
    secrets = { a: made.aSecret, b: made.bSecret }
  })

  it('alpha\'s secret reads alpha\'s closed dates — with or without naming the brand', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    for (const brand of [undefined, 'alpha']) {
      const res = await call(secrets.a, brand)
      expect(res.status).toBe(200)
      expect(await res.json()).toMatchObject({ success: true, brand: 'alpha', blackouts: [day(3)], busy: [] })
    }
    const logged = JSON.stringify(log.mock.calls)
    expect(logged).toContain('brand:current')
    expect(logged).not.toContain(secrets.a)
  })

  it('alpha\'s secret cannot read beta\'s closed dates by naming beta', async () => {
    const res = await call(secrets.a, 'beta')
    expect(res.status).toBe(403)
    const body = await res.json()
    expect(body.code).toBe('brand_mismatch')
    expect(JSON.stringify(body)).not.toContain(day(5))
  })

  it('the old sync secret keeps working during the changeover and still needs the brand', async () => {
    const res = await call(OLD_SYNC, 'beta')
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ brand: 'beta', blackouts: [day(5)], busy: [day(6)] })
    expect((await call(OLD_SYNC)).status).toBe(400)
  })

  it('once the old sync secret is removed it reads no company; a wrong or missing secret never did', async () => {
    expect((await call('not-a-secret', 'alpha')).status).toBe(401)
    expect((await call(null, 'alpha')).status).toBe(401)
    setOldSecrets(false)
    expect((await call(OLD_SYNC, 'beta')).status).toBe(401)
    expect((await call(secrets.b)).status).toBe(200)
  })
})

describe('one system, not two', () => {
  it('both routes go through the sync helper, which uses the website webhook secrets', () => {
    const helper = read('lib/sawa-sync-auth.ts')
    expect(helper).toContain("from '@/lib/website-webhook-auth'")
    expect(helper).not.toMatch(/createClient|\.from\('website_webhook_secrets'\)/)
    const departures = read('app/api/webhooks/departures/route.ts')
    expect(departures).toContain('verifySawaSyncSignature(')
    expect(departures).toContain('companyForSync(')
    expect(departures).not.toMatch(/from\('concierge_brand_mappings'\)/)
    const capacity = read('app/api/integrations/capacity/route.ts')
    expect(capacity).toContain('verifySawaSyncHeader(')
    expect(capacity).toContain('companyForSync(')
    expect(capacity).not.toMatch(/from\('concierge_brand_mappings'\)/)
    expect(capacity).not.toContain('process.env.SAWA_SYNC_SECRET')
  })
})
