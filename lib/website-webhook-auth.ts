// ============================================
// WEBSITE WEBHOOKS — one signing secret per brand (migration 551)
// ============================================
// /api/webhooks/concierge and /api/webhooks/website-lead were signed with one
// secret for every brand, and took the company from the `brand` field of the
// body. Any site holding the secret could write into any mapped company.
//
// Now:
//   * each brand has its own secret (website_webhook_secrets, sealed at rest
//     with lib/events/secrets under EVENTS_SECRET_KEY);
//   * THE BRAND COMES FROM THE SECRET THAT VERIFIED THE REQUEST. A body that
//     names a different brand is refused (brand_mismatch); a body that names
//     none takes the secret's brand;
//   * during the changeover the old shared secret (CONCIERGE_WEBHOOK_SECRET,
//     and _PREVIOUS) still verifies, with the brand from the body as before —
//     until a super admin turns it off for that brand
//     (shared_secret_allowed = false). Then a request for that brand signed
//     with the shared secret is refused (shared_secret_retired);
//   * rotating a brand's secret keeps the one before it valid for
//     ROTATION_OVERLAP_HOURS;
//   * every accepted request says which secret verified it — its kind, never
//     its value — and stamps last_own_used_at / last_shared_used_at so the
//     super admin can see a site has switched.
//
// The signature scheme itself is unchanged (lib/concierge-webhook-auth.ts):
// a website only swaps the secret it signs with.
// ============================================

import { randomBytes, timingSafeEqual } from 'crypto'
import {
  verifyConciergeSignature, getConfiguredSecrets,
  type VerifyFailureCode,
} from '@/lib/concierge-webhook-auth'
import { normalizeBrandKey } from '@/lib/concierge-brief-schema'
import { openSecret, sealSecret, eventsKeyConfigured, ROTATION_OVERLAP_HOURS } from '@/lib/events/secrets'

// The table is not in every generated type yet; queries name it in full.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any

export const SECRETS_TABLE = 'website_webhook_secrets'

/** Which secret verified a request. Logged; never the value. */
export type SecretUsed = 'brand:current' | 'brand:previous' | 'shared:current' | 'shared:previous'

export type WebsiteVerifyResult =
  | { ok: true; via: 'brand'; brandKey: string; secretUsed: 'brand:current' | 'brand:previous'; timestamp: number }
  | { ok: true; via: 'shared'; brandKey: null; secretUsed: 'shared:current' | 'shared:previous'; timestamp: number }
  | { ok: false; code: VerifyFailureCode; message: string }

interface SecretRow {
  brand_key: string
  secret_ciphertext: string
  previous_secret_ciphertext: string | null
  previous_secret_expires_at: string | null
  shared_secret_allowed: boolean
}

const COLUMNS = 'brand_key, secret_ciphertext, previous_secret_ciphertext, previous_secret_expires_at, shared_secret_allowed'

/** A new brand secret, shown to the super admin once. */
export function newBrandSecret(): string {
  return 'whsec_' + randomBytes(32).toString('base64url')
}

/** Every brand's sealed secrets. An absent table (migration 551 not applied yet) is "none". */
async function readSecretRows(db: Db): Promise<SecretRow[]> {
  const { data, error } = await db.from(SECRETS_TABLE).select(COLUMNS)
  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205' || /website_webhook_secrets/.test(error.message ?? '')) return []
    throw new Error(`website webhook secrets could not be read: ${error.message}`)
  }
  return (data ?? []) as SecretRow[]
}

/**
 * Verify a website webhook request and say WHOSE it is.
 *
 * Each brand's own secrets are tried first; the brand of the one that matches
 * is the brand of the request. Only when none matches are the shared secrets
 * tried (the changeover). Anything wrong with the header or the timestamp is
 * reported at once, as before.
 */
export async function verifyWebsiteWebhook(db: Db, params: {
  rawBody: string
  signatureHeader: string | null | undefined
  timestampHeader?: string | null | undefined
  nowSeconds?: number
  now?: Date
  /**
   * The old secrets still accepted during a changeover, when no brand's own
   * secret matches. Defaults to the website webhooks' shared pair
   * (CONCIERGE_WEBHOOK_SECRET); the Sawa sync passes its own old pair
   * (lib/sawa-sync-auth.ts).
   */
  sharedSecrets?: Array<{ label: 'current' | 'previous'; secret: string }>
}): Promise<WebsiteVerifyResult> {
  const { rawBody, signatureHeader, timestampHeader, nowSeconds } = params
  const now = params.now ?? new Date()

  const rows = await readSecretRows(db)
  const shared = params.sharedSecrets ?? getConfiguredSecrets()
  if (rows.length === 0 && shared.length === 0) {
    return { ok: false, code: 'no_secret_configured', message: 'No website webhook secret is configured on the server.' }
  }

  let sealedButNoKey = false
  for (const row of rows) {
    if (!eventsKeyConfigured()) { sealedButNoKey = true; break }
    const secrets: Array<{ label: 'current' | 'previous'; secret: string }> = []
    try {
      secrets.push({ label: 'current', secret: openSecret(row.secret_ciphertext) })
      if (row.previous_secret_ciphertext && row.previous_secret_expires_at && new Date(row.previous_secret_expires_at) > now) {
        secrets.push({ label: 'previous', secret: openSecret(row.previous_secret_ciphertext) })
      }
    } catch {
      // Sealed under another key, or damaged. Never a reason to accept.
      console.error('[website webhook] a brand secret could not be opened', { brand: row.brand_key })
      continue
    }
    const result = verifyConciergeSignature({ rawBody, signatureHeader, timestampHeader, secrets, nowSeconds })
    if (result.ok) {
      return { ok: true, via: 'brand', brandKey: row.brand_key, secretUsed: `brand:${result.secretUsed}`, timestamp: result.timestamp }
    }
    // A bad header or timestamp is the same for every secret: say so now.
    if (result.code !== 'signature_mismatch') return result
  }
  if (sealedButNoKey) {
    console.error('[website webhook] EVENTS_SECRET_KEY is not set, so brand secrets cannot be opened; only the shared secret can verify')
  }

  if (shared.length === 0) {
    return { ok: false, code: 'signature_mismatch', message: 'Signature does not match any configured secret.' }
  }
  const result = verifyConciergeSignature({ rawBody, signatureHeader, timestampHeader, secrets: shared, nowSeconds })
  if (!result.ok) return result
  return { ok: true, via: 'shared', brandKey: null, secretUsed: `shared:${result.secretUsed}`, timestamp: result.timestamp }
}

/**
 * Whose secret is this, exactly? For the one feed that presents its secret in
 * a header instead of signing with it (GET /api/integrations/capacity).
 * Compared in constant time against every brand's current secret and, inside
 * the rotation overlap, the one before it. Null when it is nobody's.
 */
export async function matchBrandSecret(db: Db, provided: string | null | undefined, now: Date = new Date()):
  Promise<{ brandKey: string; secretUsed: 'brand:current' | 'brand:previous' } | null> {
  if (!provided) return null
  const rows = await readSecretRows(db)
  if (rows.length === 0) return null
  if (!eventsKeyConfigured()) {
    console.error('[website webhook] EVENTS_SECRET_KEY is not set, so brand secrets cannot be opened')
    return null
  }
  const given = Buffer.from(provided)
  const same = (secret: string) => {
    const want = Buffer.from(secret)
    return given.length === want.length && timingSafeEqual(given, want)
  }
  let found: { brandKey: string; secretUsed: 'brand:current' | 'brand:previous' } | null = null
  for (const row of rows) {
    try {
      if (same(openSecret(row.secret_ciphertext))) found ??= { brandKey: row.brand_key, secretUsed: 'brand:current' }
      if (row.previous_secret_ciphertext && row.previous_secret_expires_at && new Date(row.previous_secret_expires_at) > now
        && same(openSecret(row.previous_secret_ciphertext))) {
        found ??= { brandKey: row.brand_key, secretUsed: 'brand:previous' }
      }
    } catch {
      console.error('[website webhook] a brand secret could not be opened', { brand: row.brand_key })
    }
  }
  return found
}

export type BrandDecision =
  | { ok: true; brand: string | null }
  | { ok: false; status: number; code: 'brand_mismatch' | 'shared_secret_retired'; message: string }

/**
 * The brand a verified request may act for.
 *
 *   - verified with a brand's secret: that brand. A body naming another is
 *     refused; a body naming none takes it.
 *   - verified with the shared secret: the body's brand, as before — unless
 *     that brand has retired the shared secret.
 *
 * `tenantBrandsRetired` covers the old no-brand path (a request with no brand
 * goes to CONCIERGE_WEBHOOK_TENANT_ID): pass the resolved company's id to
 * `sharedSecretRetiredForTenant` and refuse when it says so.
 */
export async function brandForRequest(db: Db, verified: Extract<WebsiteVerifyResult, { ok: true }>, bodyBrand: unknown): Promise<BrandDecision> {
  const named = normalizeBrandKey(bodyBrand)
  if (verified.via === 'brand') {
    if (named && named !== verified.brandKey) {
      return {
        ok: false, status: 403, code: 'brand_mismatch',
        message: `This request is signed with the secret of "${verified.brandKey}" but names the brand "${named}".`,
      }
    }
    return { ok: true, brand: verified.brandKey }
  }
  if (named) {
    const row = (await readSecretRows(db)).find(r => r.brand_key === named)
    if (row && !row.shared_secret_allowed) {
      return {
        ok: false, status: 401, code: 'shared_secret_retired',
        message: `The shared secret is no longer accepted for "${named}". Sign with that brand's own secret.`,
      }
    }
  }
  return { ok: true, brand: named }
}

/** On the shared secret with no brand in the body: has any brand of this company retired the shared secret? */
export async function sharedSecretRetiredForTenant(db: Db, tenantId: string): Promise<boolean> {
  const retired = (await readSecretRows(db)).filter(r => !r.shared_secret_allowed).map(r => r.brand_key)
  if (retired.length === 0) return false
  const { data, error } = await db.from('concierge_brand_mappings').select('brand_key').eq('tenant_id', tenantId).in('brand_key', retired)
  if (error) throw new Error(`brand mappings could not be read: ${error.message}`)
  return (data ?? []).length > 0
}

/** Best-effort: when this brand last verified with its own / the shared secret. Never fails the request. */
export async function stampSecretUse(db: Db, brand: string | null, secretUsed: SecretUsed, now: Date = new Date()): Promise<void> {
  if (!brand) return
  try {
    const column = secretUsed.startsWith('brand:') ? 'last_own_used_at' : 'last_shared_used_at'
    const { error } = await db.from(SECRETS_TABLE).update({ [column]: now.toISOString() }).eq('brand_key', brand)
    if (error && error.code !== '42P01' && error.code !== 'PGRST205') console.warn('[website webhook] secret use not recorded', { brand, error: error.message })
  } catch (err) {
    console.warn('[website webhook] secret use not recorded', { brand, error: (err as Error).message })
  }
}

// ============================================
// Super admin: create, rotate, retire the shared secret
// ============================================

export type IssueResult =
  | { ok: true; secret: string; rotated: boolean; previousValidUntil: string | null }
  | { ok: false; status: number; error: string }

/**
 * Give a brand its own secret, or replace it. Returns the secret ONCE — it is
 * stored sealed and cannot be shown again. On a replacement the secret before
 * it stays valid for ROTATION_OVERLAP_HOURS, so the website can be updated
 * without losing a request.
 */
export async function issueBrandSecret(db: Db, input: { brandKey: unknown; actorId: string; now?: Date }): Promise<IssueResult> {
  const brandKey = normalizeBrandKey(input.brandKey)
  if (!brandKey) return { ok: false, status: 400, error: 'brand_key is required.' }
  if (!eventsKeyConfigured()) {
    return { ok: false, status: 503, error: 'EVENTS_SECRET_KEY is not set on the server, so a secret cannot be stored safely. Nothing was created.' }
  }
  const now = input.now ?? new Date()

  const { data: mapping, error: mapError } = await db.from('concierge_brand_mappings').select('brand_key').eq('brand_key', brandKey).maybeSingle()
  if (mapError) throw new Error(`brand mapping could not be read: ${mapError.message}`)
  if (!mapping) return { ok: false, status: 404, error: `No mapping for brand "${brandKey}". Map the brand to a company first.` }

  const { data: existing, error: readError } = await db.from(SECRETS_TABLE).select('brand_key, secret_ciphertext').eq('brand_key', brandKey).maybeSingle()
  if (readError) throw new Error(`website webhook secrets could not be read: ${readError.message}`)

  const secret = newBrandSecret()
  const sealed = sealSecret(secret)

  if (!existing) {
    const { error } = await db.from(SECRETS_TABLE).insert({
      brand_key: brandKey, secret_ciphertext: sealed, shared_secret_allowed: true, created_by: input.actorId,
    })
    if (error) throw new Error(`the secret could not be saved: ${error.message}`)
    return { ok: true, secret, rotated: false, previousValidUntil: null }
  }

  const until = new Date(now.getTime() + ROTATION_OVERLAP_HOURS * 3600_000).toISOString()
  const { error } = await db.from(SECRETS_TABLE).update({
    secret_ciphertext: sealed,
    previous_secret_ciphertext: existing.secret_ciphertext,
    previous_secret_expires_at: until,
    rotated_by: input.actorId,
    rotated_at: now.toISOString(),
    updated_at: now.toISOString(),
  }).eq('brand_key', brandKey)
  if (error) throw new Error(`the secret could not be saved: ${error.message}`)
  return { ok: true, secret, rotated: true, previousValidUntil: until }
}

/** Accept, or stop accepting, the shared secret for a brand that has its own. */
export async function setSharedSecretAllowed(db: Db, input: { brandKey: unknown; allowed: boolean }): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const brandKey = normalizeBrandKey(input.brandKey)
  if (!brandKey) return { ok: false, status: 400, error: 'brand_key is required.' }
  const { data, error } = await db.from(SECRETS_TABLE)
    .update({ shared_secret_allowed: input.allowed, updated_at: new Date().toISOString() })
    .eq('brand_key', brandKey).select('brand_key')
  if (error) throw new Error(`the setting could not be saved: ${error.message}`)
  if ((data ?? []).length === 0) {
    return { ok: false, status: 409, error: `"${brandKey}" has no secret of its own yet. Create one before retiring the shared secret.` }
  }
  return { ok: true }
}
