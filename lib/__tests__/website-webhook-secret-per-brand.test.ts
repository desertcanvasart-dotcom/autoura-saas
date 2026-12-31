// Website webhooks: one secret per brand (migration 551, audit finding X3).
//
// Before: one secret signed the website webhooks for every brand and the
// company came from the body's `brand`. A site holding the secret could file
// into any mapped company. Now the brand comes from the secret that verified
// the request.
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'
import { buildSignatureHeader } from '@/lib/concierge-webhook-auth'

const root = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8')

const TENANT_A = '11111111-1111-1111-1111-111111111111'
const TENANT_B = '22222222-2222-2222-2222-222222222222'
const ADMIN = '99999999-9999-9999-9999-999999999999'
const SHARED = 'shared-secret-for-tests-only'
const NOW = 1_800_000_000

// ---------- a small in-memory stand-in for the two tables ----------
type Row = Record<string, any>
function fakeDb(seed: { mappings: Row[]; secrets?: Row[]; noSecretsTable?: boolean }) {
  const tables: Record<string, Row[]> = {
    concierge_brand_mappings: seed.mappings.map(r => ({ active: true, ...r })),
    website_webhook_secrets: (seed.secrets ?? []).map(r => ({ ...r })),
  }
  const from = (table: string) => {
    const filters: Array<(r: Row) => boolean> = []
    let op: 'select' | 'update' | 'insert' = 'select'
    let patch: Row = {}
    const run = () => {
      if (table === 'website_webhook_secrets' && seed.noSecretsTable) {
        return { data: null, error: { code: '42P01', message: 'relation "website_webhook_secrets" does not exist' } }
      }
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
      update: (p: Row) => { op = 'update'; patch = p; return self },
      insert: (p: Row) => { op = 'insert'; patch = p; return self },
      maybeSingle: async () => { const r = run(); return { data: r.data?.[0] ?? null, error: r.error } },
      then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, bad),
    }
    return self
  }
  return { from, tables }
}

const sign = (secret: string, body: string, t = NOW) => buildSignatureHeader(secret, t, body)
const bodyFor = (brand?: string) => JSON.stringify({ ...(brand ? { brand } : {}), reference: 'REF-1', kind: 'trip', email: 'someone@example.com' })

let auth: typeof import('@/lib/website-webhook-auth')
const savedEnv = { ...process.env }

beforeAll(async () => {
  process.env.EVENTS_SECRET_KEY = 'a-test-key-of-enough-length-000'
  process.env.CONCIERGE_WEBHOOK_SECRET = SHARED
  delete process.env.CONCIERGE_WEBHOOK_SECRET_PREVIOUS
  auth = await import('@/lib/website-webhook-auth')
})
afterAll(() => { process.env = savedEnv })

/** Two mapped brands; `a` and (optionally) `b` given their own secrets. */
async function twoBrands(opts: { bHasSecret?: boolean } = {}) {
  const db = fakeDb({ mappings: [{ brand_key: 'alpha', tenant_id: TENANT_A }, { brand_key: 'beta', tenant_id: TENANT_B }] })
  const a = await auth.issueBrandSecret(db, { brandKey: 'alpha', actorId: ADMIN })
  if (!a.ok) throw new Error('setup')
  let bSecret: string | null = null
  if (opts.bHasSecret) {
    const b = await auth.issueBrandSecret(db, { brandKey: 'beta', actorId: ADMIN })
    if (!b.ok) throw new Error('setup')
    bSecret = b.secret
  }
  return { db, aSecret: a.secret, bSecret }
}

describe('a brand\'s secret is stored sealed', () => {
  it('never readable in the row, shown once, and recorded with who created it', async () => {
    const { db, aSecret } = await twoBrands()
    const row = db.tables.website_webhook_secrets[0]
    expect(aSecret.startsWith('whsec_')).toBe(true)
    expect(row.secret_ciphertext.startsWith('evs:v1:')).toBe(true)
    expect(JSON.stringify(row)).not.toContain(aSecret)
    expect(row.created_by).toBe(ADMIN)
    expect(row.shared_secret_allowed).toBe(true)
  })

  it('with no encryption key, no secret is created or stored', async () => {
    const db = fakeDb({ mappings: [{ brand_key: 'alpha', tenant_id: TENANT_A }] })
    const key = process.env.EVENTS_SECRET_KEY
    delete process.env.EVENTS_SECRET_KEY
    try {
      const r = await auth.issueBrandSecret(db, { brandKey: 'alpha', actorId: ADMIN })
      expect(r).toMatchObject({ ok: false, status: 503 })
      expect(db.tables.website_webhook_secrets).toHaveLength(0)
    } finally { process.env.EVENTS_SECRET_KEY = key }
  })

  it('a brand that is not mapped to a company gets none', async () => {
    const db = fakeDb({ mappings: [] })
    expect(await auth.issueBrandSecret(db, { brandKey: 'ghost', actorId: ADMIN })).toMatchObject({ ok: false, status: 404 })
  })
})

describe('the brand comes from the secret that verified the request', () => {
  it('a request signed with alpha\'s secret is alpha\'s', async () => {
    const { db, aSecret } = await twoBrands()
    const raw = bodyFor('alpha')
    const v = await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign(aSecret, raw), nowSeconds: NOW })
    expect(v).toMatchObject({ ok: true, via: 'brand', brandKey: 'alpha', secretUsed: 'brand:current' })
    if (v.ok) expect(await auth.brandForRequest(db, v, 'alpha')).toEqual({ ok: true, brand: 'alpha' })
  })

  it('signed with alpha\'s secret but naming beta: refused', async () => {
    const { db, aSecret } = await twoBrands({ bHasSecret: true })
    const raw = bodyFor('beta')
    const v = await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign(aSecret, raw), nowSeconds: NOW })
    expect(v.ok).toBe(true)
    if (!v.ok) return
    expect(v.brandKey).toBe('alpha')
    expect(await auth.brandForRequest(db, v, 'beta')).toMatchObject({ ok: false, status: 403, code: 'brand_mismatch' })
  })

  it('signed with alpha\'s secret and naming no brand: alpha, never a default company', async () => {
    const { db, aSecret } = await twoBrands()
    const raw = bodyFor()
    const v = await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign(aSecret, raw), nowSeconds: NOW })
    if (!v.ok) throw new Error('should verify')
    expect(await auth.brandForRequest(db, v, undefined)).toEqual({ ok: true, brand: 'alpha' })
  })

  it('the brand name is compared without case or spaces', async () => {
    const { db, aSecret } = await twoBrands()
    const raw = bodyFor(' Alpha ')
    const v = await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign(aSecret, raw), nowSeconds: NOW })
    if (!v.ok) throw new Error('should verify')
    expect(await auth.brandForRequest(db, v, ' Alpha ')).toEqual({ ok: true, brand: 'alpha' })
  })

  it('a wrong secret, a tampered body and an old timestamp are refused', async () => {
    const { db, aSecret } = await twoBrands()
    const raw = bodyFor('alpha')
    expect(await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign('not-a-secret', raw), nowSeconds: NOW }))
      .toMatchObject({ ok: false, code: 'signature_mismatch' })
    expect(await auth.verifyWebsiteWebhook(db, { rawBody: raw + ' ', signatureHeader: sign(aSecret, raw), nowSeconds: NOW }))
      .toMatchObject({ ok: false, code: 'signature_mismatch' })
    expect(await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign(aSecret, raw, NOW - 4000), nowSeconds: NOW }))
      .toMatchObject({ ok: false, code: 'timestamp_expired' })
  })
})

describe('the changeover: old and new secrets', () => {
  it('the shared secret still verifies, and is reported as the shared one', async () => {
    const { db } = await twoBrands()
    const raw = bodyFor('alpha')
    const v = await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign(SHARED, raw), nowSeconds: NOW })
    expect(v).toMatchObject({ ok: true, via: 'shared', brandKey: null, secretUsed: 'shared:current' })
    if (v.ok) expect(await auth.brandForRequest(db, v, 'alpha')).toEqual({ ok: true, brand: 'alpha' })
  })

  it('once the shared secret is retired for beta, it cannot file for beta — the attack this closes', async () => {
    const { db } = await twoBrands({ bHasSecret: true })
    expect(await auth.setSharedSecretAllowed(db, { brandKey: 'beta', allowed: false })).toEqual({ ok: true })
    const raw = bodyFor('beta')
    const v = await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign(SHARED, raw), nowSeconds: NOW })
    if (!v.ok) throw new Error('the shared secret itself still verifies')
    expect(await auth.brandForRequest(db, v, 'beta')).toMatchObject({ ok: false, status: 401, code: 'shared_secret_retired' })
    // alpha has not retired it: still served.
    expect(await auth.brandForRequest(db, v, 'alpha')).toEqual({ ok: true, brand: 'alpha' })
    // and the no-brand path into beta's company is closed too.
    expect(await auth.sharedSecretRetiredForTenant(db, TENANT_B)).toBe(true)
    expect(await auth.sharedSecretRetiredForTenant(db, TENANT_A)).toBe(false)
  })

  it('the shared secret cannot be retired for a brand with no secret of its own', async () => {
    const { db } = await twoBrands()
    expect(await auth.setSharedSecretAllowed(db, { brandKey: 'beta', allowed: false })).toMatchObject({ ok: false, status: 409 })
  })

  it('after a rotation the secret before it works for 24 hours, then stops', async () => {
    const { db, aSecret: first } = await twoBrands()
    const at = new Date(NOW * 1000)
    const second = await auth.issueBrandSecret(db, { brandKey: 'alpha', actorId: ADMIN, now: at })
    if (!second.ok) throw new Error('rotate')
    expect(second.rotated).toBe(true)
    expect(db.tables.website_webhook_secrets[0].rotated_by).toBe(ADMIN)
    const raw = bodyFor('alpha')
    const during = new Date(at.getTime() + 23 * 3600_000)
    const after = new Date(at.getTime() + 25 * 3600_000)
    const secs = (d: Date) => Math.floor(d.getTime() / 1000)
    expect(await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign(second.secret, raw, secs(during)), nowSeconds: secs(during), now: during }))
      .toMatchObject({ ok: true, secretUsed: 'brand:current' })
    expect(await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign(first, raw, secs(during)), nowSeconds: secs(during), now: during }))
      .toMatchObject({ ok: true, brandKey: 'alpha', secretUsed: 'brand:previous' })
    expect(await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign(first, raw, secs(after)), nowSeconds: secs(after), now: after }))
      .toMatchObject({ ok: false, code: 'signature_mismatch' })
  })

  it('which secret verified is recorded per brand — a time, never a value', async () => {
    const { db, aSecret } = await twoBrands()
    const when = new Date('2027-01-02T03:04:05Z')
    await auth.stampSecretUse(db, 'alpha', 'shared:current', when)
    expect(db.tables.website_webhook_secrets[0].last_shared_used_at).toBe(when.toISOString())
    expect(db.tables.website_webhook_secrets[0].last_own_used_at ?? null).toBe(null)
    await auth.stampSecretUse(db, 'alpha', 'brand:current', when)
    expect(db.tables.website_webhook_secrets[0].last_own_used_at).toBe(when.toISOString())
    expect(JSON.stringify(db.tables.website_webhook_secrets)).not.toContain(aSecret)
  })

  it('before migration 551 is applied, the shared secret works exactly as before', async () => {
    const db = fakeDb({ mappings: [{ brand_key: 'alpha', tenant_id: TENANT_A }], noSecretsTable: true })
    const raw = bodyFor('alpha')
    const v = await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign(SHARED, raw), nowSeconds: NOW })
    expect(v).toMatchObject({ ok: true, via: 'shared' })
    if (v.ok) expect(await auth.brandForRequest(db, v, 'alpha')).toEqual({ ok: true, brand: 'alpha' })
    await expect(auth.stampSecretUse(db, 'alpha', 'shared:current')).resolves.toBeUndefined()
  })

  it('if the encryption key is lost, brand secrets stop verifying but nothing else is accepted in their place', async () => {
    const { db, aSecret } = await twoBrands()
    const key = process.env.EVENTS_SECRET_KEY
    delete process.env.EVENTS_SECRET_KEY
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const raw = bodyFor('alpha')
      expect(await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign(aSecret, raw), nowSeconds: NOW }))
        .toMatchObject({ ok: false, code: 'signature_mismatch' })
      expect(await auth.verifyWebsiteWebhook(db, { rawBody: raw, signatureHeader: sign(SHARED, raw), nowSeconds: NOW }))
        .toMatchObject({ ok: true, via: 'shared' })
    } finally { process.env.EVENTS_SECRET_KEY = key; spy.mockRestore() }
  })
})

// ---------- the website enquiry route, end to end ----------
const state = vi.hoisted(() => ({ db: null as any, filed: [] as Array<{ tenantId: string; reference: string }> }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from: (t: string) => state.db.from(t) }) }))
vi.mock('@/lib/notifications', () => ({ notifyTeam: vi.fn(), bellSnippet: (s: string) => s }))
vi.mock('@/lib/publish/external-enquiry', async orig => ({
  ...(await orig<typeof import('@/lib/publish/external-enquiry')>()),
  recordExternalEnquiry: vi.fn(async (_db: unknown, tenantId: string, e: { reference: string }) => {
    state.filed.push({ tenantId, reference: e.reference })
    return { status: 'created', enquiryId: 'e1', clientId: 'c1' }
  }),
}))

describe('POST /api/webhooks/website-lead', () => {
  let POST: (req: any) => Promise<Response>
  let secrets: { a: string; b: string }
  const call = (secret: string, brand?: string) => {
    const raw = bodyFor(brand)
    const t = Math.floor(Date.now() / 1000)
    return POST(new Request('https://app.test/api/webhooks/website-lead', {
      method: 'POST', body: raw, headers: { 'x-autoura-signature': sign(secret, raw, t), 'x-autoura-timestamp': String(t) },
    }))
  }

  beforeAll(async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://db.test'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test'
    ;({ POST } = await import('@/app/api/webhooks/website-lead/route'))
  })
  beforeEach(async () => {
    const made = await twoBrands({ bHasSecret: true })
    state.db = made.db
    state.filed = []
    secrets = { a: made.aSecret, b: made.bSecret! }
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('files alpha\'s enquiry for alpha\'s company and logs the kind of secret, not its value', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const res = await call(secrets.a, 'alpha')
    expect(res.status).toBe(200)
    expect(state.filed).toEqual([{ tenantId: TENANT_A, reference: 'REF-1' }])
    const logged = JSON.stringify(log.mock.calls)
    expect(logged).toContain('brand:current')
    expect(logged).not.toContain(secrets.a)
    expect(state.db.tables.website_webhook_secrets.find((r: Row) => r.brand_key === 'alpha').last_own_used_at).toBeTruthy()
  })

  it('alpha\'s website cannot file into beta\'s company by naming beta', async () => {
    const res = await call(secrets.a, 'beta')
    expect(res.status).toBe(403)
    expect((await res.json()).code).toBe('brand_mismatch')
    expect(state.filed).toEqual([])
  })

  it('the shared secret still works for a brand until it is retired, then is refused', async () => {
    expect((await call(SHARED, 'beta')).status).toBe(200)
    expect(state.filed).toEqual([{ tenantId: TENANT_B, reference: 'REF-1' }])
    expect(state.db.tables.website_webhook_secrets.find((r: Row) => r.brand_key === 'beta').last_shared_used_at).toBeTruthy()

    state.filed = []
    await auth.setSharedSecretAllowed(state.db, { brandKey: 'beta', allowed: false })
    const res = await call(SHARED, 'beta')
    expect(res.status).toBe(401)
    expect((await res.json()).code).toBe('shared_secret_retired')
    expect(state.filed).toEqual([])
    // beta's own secret goes on working.
    expect((await call(secrets.b, 'beta')).status).toBe(200)
    expect(state.filed).toEqual([{ tenantId: TENANT_B, reference: 'REF-1' }])
  })

  it('an unsigned request is refused', async () => {
    const res = await POST(new Request('https://app.test/api/webhooks/website-lead', { method: 'POST', body: bodyFor('alpha') }))
    expect(res.status).toBe(401)
    expect(state.filed).toEqual([])
  })
})

describe('the concierge webhook and the admin route', () => {
  const concierge = read('app/api/webhooks/concierge/route.ts')
  const admin = read('app/api/super-admin/concierge-brands/secret/route.ts')

  it('the concierge webhook takes the brand from the verified secret', () => {
    expect(concierge).toContain('verifyWebsiteWebhook(')
    expect(concierge).toContain('brandForRequest(getSupabase(), verify, validation.payload.brand)')
    expect(concierge).toContain('resolveConciergeTenant(getSupabase(), decided.brand)')
    expect(concierge).not.toContain('resolveConciergeTenant(getSupabase(), validation.payload.brand)')
    expect(concierge).toContain('sharedSecretRetiredForTenant(')
    expect(concierge).not.toMatch(/verifyConciergeSignature\(/)
  })

  it('only super admins manage secrets, and the status never includes one', () => {
    expect(admin.match(/requireSuperAdmin\(\)/g)?.length).toBe(3)
    const columns = admin.match(/const STATUS_COLUMNS = '([^']+)'/)![1]
    expect(columns).not.toContain('ciphertext')
    expect(admin).toContain("'Cache-Control': 'no-store'")
  })
})

describe('migration 551', () => {
  it('creates a table nobody but the service role can reach, twice over', async () => {
    const db = new PGlite()
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE concierge_brand_mappings (brand_key TEXT UNIQUE NOT NULL, tenant_id UUID NOT NULL);
      INSERT INTO concierge_brand_mappings VALUES ('alpha', '${TENANT_A}');
    `)
    const sql = read('supabase/migrations/551_website_webhook_secrets.sql')
    await db.exec(sql)
    await db.exec(sql)
    const rls = await db.query<{ relrowsecurity: boolean }>(`SELECT relrowsecurity FROM pg_class WHERE relname = 'website_webhook_secrets'`)
    expect(rls.rows[0].relrowsecurity).toBe(true)
    const policies = await db.query(`SELECT 1 FROM pg_policies WHERE tablename = 'website_webhook_secrets'`)
    expect(policies.rows).toHaveLength(0)
    const grants = await db.query(`SELECT 1 FROM information_schema.role_table_grants WHERE table_name = 'website_webhook_secrets' AND grantee IN ('anon','authenticated','PUBLIC')`)
    expect(grants.rows).toHaveLength(0)
    // A readable secret cannot be stored, and deleting the mapping deletes the secret.
    await expect(db.exec(`INSERT INTO website_webhook_secrets (brand_key, secret_ciphertext) VALUES ('alpha', 'plain-text')`)).rejects.toThrow()
    await db.exec(`INSERT INTO website_webhook_secrets (brand_key, secret_ciphertext) VALUES ('alpha', 'evs:v1:abc')`)
    await db.exec(`DELETE FROM concierge_brand_mappings WHERE brand_key = 'alpha'`)
    expect((await db.query(`SELECT 1 FROM website_webhook_secrets`)).rows).toHaveLength(0)
  }, 30000)
})
