// ============================================
// API: DEPARTURE MIRROR WEBHOOK (Sawa -> Autoura)
// ============================================
// POST /api/webhooks/departures
// Receives signed `departure.sync` snapshots from the Sawa seat-pooling
// platform and upserts them into tour_departures for the mapped tenant.
//
// Auth:    HMAC-SHA256, X-Autoura-Signature: t=<unix>,v1=<hex> over
//          `${t}.${rawBody}` — same envelope as the concierge webhook.
//          Signed with the BRAND'S OWN secret (website_webhook_secrets,
//          the one its website already signs enquiries with). The old
//          SAWA_SYNC_SECRET / _PREVIOUS pair is still accepted while it
//          is set on the server (the changeover). lib/sawa-sync-auth.ts.
// Routing: THE COMPANY COMES FROM THE SECRET THAT VERIFIED THE REQUEST.
//          A payload naming another brand is a 403 brand_mismatch. Only
//          on the old sync secret does the payload `brand` still choose.
//          Strict either way: an unknown or inactive brand is a 422 —
//          mirrored data must never land in a guessed tenant; there is
//          deliberately NO fallback.
// Idempotency: (tenant_id, external_source='sawa', external_id) upsert.
// pending_review departures are Sawa-internal and are skipped.
// ============================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  signConciergePayload,
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  REQUEST_ID_HEADER,
  DEFAULT_TOLERANCE_SECONDS,
} from '@/lib/concierge-webhook-auth'
import { validateDepartureSync, upsertMirroredDeparture, MIRROR_SOURCE } from '@/lib/departure-mirror'
import { verifySawaSyncSignature, companyForSync, legacySyncSecrets } from '@/lib/sawa-sync-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

let _supabase: SupabaseClient<any, any, any, any, any> | null = null
function getSupabase(): SupabaseClient<any, any, any, any, any> {
  if (!_supabase) {
    _supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
  }
  return _supabase
}

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status })
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get(REQUEST_ID_HEADER) || null
  const rawBody = await request.text()

  const verify = await verifySawaSyncSignature(getSupabase(), {
    rawBody,
    signatureHeader: request.headers.get(SIGNATURE_HEADER),
    timestampHeader: request.headers.get(TIMESTAMP_HEADER),
  })
  if (!verify.ok) {
    const status = verify.code === 'no_secret_configured' ? 500 : 401
    console.warn('[departure-mirror] signature rejected', { requestId, code: verify.code })
    return json({ success: false, error: verify.message, code: verify.code }, status)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(rawBody)
  } catch {
    return json({ success: false, error: 'Request body is not valid JSON.' }, 400)
  }

  const validation = validateDepartureSync(parsed)
  if (!validation.ok) {
    return json(
      { success: false, error: 'Payload failed validation.', field: validation.errors[0]?.field, errors: validation.errors },
      422
    )
  }

  // The company is the one whose secret verified the request. Strict: no
  // env/oldest-tenant fallback, mirrored rows never land in a guessed tenant.
  const company = await companyForSync(getSupabase(), verify, validation.payload.brand)
  if (!company.ok) {
    console.warn('[departure-mirror] refused', { requestId, code: company.code, secret_used: verify.secretUsed })
    return json({ success: false, error: company.message, code: company.code }, company.status)
  }
  const brandKey = company.brandKey

  try {
    const result = await upsertMirroredDeparture(getSupabase(), company.tenantId, validation.payload)
    console.log('[departure-mirror] sync', {
      requestId,
      brand: brandKey,
      secret_used: verify.secretUsed,
      external_id: String(validation.payload.departure?.externalId),
      outcome: result.outcome,
    })
    return json({ success: true, data: { outcome: result.outcome, departure_id: result.departureId } }, 200)
  } catch (error: any) {
    console.error('[departure-mirror] upsert failed', { requestId, error: error?.message })
    return json({ success: false, error: 'Failed to store the departure. Safe to retry.' }, 500)
  }
}

// GET — health + signing contract + reproducible test vector, mirroring the
// concierge webhook's self-diagnostic.
export async function GET() {
  const TEST_SECRET = 'whsec_test_departures_autoura'
  const TEST_TIMESTAMP = 1735732800
  const TEST_BODY = '{"brand":"sawa-tours","departure":{"externalId":"1"}}'
  const expected = signConciergePayload(TEST_SECRET, TEST_TIMESTAMP, TEST_BODY)

  return json(
    {
      endpoint: 'Departure Mirror Webhook (Sawa -> Autoura)',
      status: 'active',
      method: 'POST',
      url: `${process.env.NEXT_PUBLIC_APP_URL || ''}/api/webhooks/departures`,
      signature: {
        header: `${SIGNATURE_HEADER}: t=<unix>,v1=<hexdigest>`,
        companion_header: `${TIMESTAMP_HEADER}: <unix>`,
        signed_content: '`${t}.${rawBody}`',
        algorithm: 'HMAC-SHA256, lowercase hex',
        tolerance_seconds: DEFAULT_TOLERANCE_SECONDS,
        secret: "the brand's own secret (the one its website signs enquiries with)",
        changeover: 'the old SAWA_SYNC_SECRET / SAWA_SYNC_SECRET_PREVIOUS is still accepted while it is set on the server',
      },
      old_sync_secrets_configured: legacySyncSecrets().length,
      routing: 'the brand of the secret that verified the request -> concierge_brand_mappings (strict; no fallback); a payload naming another brand is refused',
      idempotency: `(tenant_id, external_source='${MIRROR_SOURCE}', external_id) upsert; pending_review is skipped`,
      test_vector: {
        secret: TEST_SECRET,
        timestamp: TEST_TIMESTAMP,
        body: TEST_BODY,
        expected_signature_header: `t=${TEST_TIMESTAMP},v1=${expected}`,
      },
    },
    200
  )
}
