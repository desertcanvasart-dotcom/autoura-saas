// ============================================
// SAWA SYNC — the company comes from the secret (phase 0b)
// ============================================
// POST /api/webhooks/departures and GET /api/integrations/capacity were
// guarded by one secret (SAWA_SYNC_SECRET) and then took the company from the
// `brand` named in the request. Whoever held the secret could write departures
// into, or read the closed dates of, ANY mapped company by naming its brand.
//
// Now, the same rule as the website webhooks (lib/website-webhook-auth.ts,
// migration 551) and the same secrets — no second system:
//   * a brand's OWN secret (website_webhook_secrets) verifies the request, and
//     THE COMPANY IS THAT BRAND'S. A request that names another brand is
//     refused (brand_mismatch); one that names none takes the secret's brand;
//   * during the changeover the old SAWA_SYNC_SECRET (and _PREVIOUS) still
//     verifies, with the brand from the request as before. It stops when the
//     variable is removed from the server: only one website holds it, so
//     there is no per-brand switch to keep;
//   * every accepted request logs which kind of secret verified it —
//     brand:current, brand:previous, sync:current or sync:previous — never
//     its value.
// ============================================

import { timingSafeEqual } from 'crypto'
import type { VerifyFailureCode } from '@/lib/concierge-webhook-auth'
import { normalizeBrandKey } from '@/lib/concierge-brief-schema'
import { verifyWebsiteWebhook, matchBrandSecret, stampSecretUse } from '@/lib/website-webhook-auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any

/** Which secret verified a sync request. Logged; never the value. */
export type SyncSecretUsed = 'brand:current' | 'brand:previous' | 'sync:current' | 'sync:previous'

export type SyncVerified =
  | { ok: true; via: 'brand'; brandKey: string; secretUsed: 'brand:current' | 'brand:previous' }
  | { ok: true; via: 'sync'; brandKey: null; secretUsed: 'sync:current' | 'sync:previous' }

export type SyncVerifyResult = SyncVerified | { ok: false; code: VerifyFailureCode; message: string }

/** The old one-for-everything secrets, while they are still set on the server. */
export function legacySyncSecrets(): Array<{ label: 'current' | 'previous'; secret: string }> {
  const out: Array<{ label: 'current' | 'previous'; secret: string }> = []
  if (process.env.SAWA_SYNC_SECRET) out.push({ label: 'current', secret: process.env.SAWA_SYNC_SECRET })
  if (process.env.SAWA_SYNC_SECRET_PREVIOUS) out.push({ label: 'previous', secret: process.env.SAWA_SYNC_SECRET_PREVIOUS })
  return out
}

/** A signed sync request (the departures webhook): each brand's own secret first, then the old sync pair. */
export async function verifySawaSyncSignature(db: Db, params: {
  rawBody: string
  signatureHeader: string | null | undefined
  timestampHeader?: string | null | undefined
  nowSeconds?: number
  now?: Date
}): Promise<SyncVerifyResult> {
  const result = await verifyWebsiteWebhook(db, { ...params, sharedSecrets: legacySyncSecrets() })
  if (!result.ok) return result
  if (result.via === 'brand') return { ok: true, via: 'brand', brandKey: result.brandKey, secretUsed: result.secretUsed }
  return { ok: true, via: 'sync', brandKey: null, secretUsed: result.secretUsed === 'shared:current' ? 'sync:current' : 'sync:previous' }
}

/** A sync request that presents its secret in a header (the capacity feed). Null when it is nobody's. */
export async function verifySawaSyncHeader(db: Db, provided: string | null | undefined, now: Date = new Date()): Promise<SyncVerified | null> {
  if (!provided) return null
  const own = await matchBrandSecret(db, provided, now)
  if (own) return { ok: true, via: 'brand', brandKey: own.brandKey, secretUsed: own.secretUsed }
  const given = Buffer.from(provided)
  for (const s of legacySyncSecrets()) {
    const want = Buffer.from(s.secret)
    if (given.length === want.length && timingSafeEqual(given, want)) {
      return { ok: true, via: 'sync', brandKey: null, secretUsed: `sync:${s.label}` }
    }
  }
  return null
}

export type SyncCompany =
  | { ok: true; tenantId: string; brandKey: string }
  | { ok: false; status: number; code: 'brand_mismatch' | 'brand_required' | 'unknown_brand'; message: string }

/**
 * The company a verified sync request acts for.
 *
 *   - verified with a brand's own secret: that brand's company. Naming another
 *     brand is refused; naming none is fine.
 *   - verified with the old sync secret: the brand the request names, as before.
 *
 * Either way the brand must be mapped and active: mirrored data never lands
 * in a guessed company, so there is no fallback.
 */
export async function companyForSync(db: Db, verified: SyncVerified, namedBrand: unknown): Promise<SyncCompany> {
  const named = normalizeBrandKey(namedBrand)
  let brandKey: string
  if (verified.via === 'brand') {
    if (named && named !== verified.brandKey) {
      return {
        ok: false, status: 403, code: 'brand_mismatch',
        message: `This request is signed with the secret of "${verified.brandKey}" but names the brand "${named}".`,
      }
    }
    brandKey = verified.brandKey
  } else {
    if (!named) return { ok: false, status: 400, code: 'brand_required', message: 'brand is required.' }
    brandKey = named
  }

  const { data: mapping, error } = await db
    .from('concierge_brand_mappings')
    .select('tenant_id, active')
    .eq('brand_key', brandKey)
    .maybeSingle()
  if (error) throw new Error(`brand mapping could not be read: ${error.message}`)
  if (!mapping || !mapping.active) {
    return { ok: false, status: 422, code: 'unknown_brand', message: `No active tenant mapping for brand "${brandKey}".` }
  }
  // Shows on the super admin screen that the site has switched ("Own secret last used").
  if (verified.via === 'brand') await stampSecretUse(db, brandKey, verified.secretUsed)
  return { ok: true, tenantId: mapping.tenant_id as string, brandKey }
}
