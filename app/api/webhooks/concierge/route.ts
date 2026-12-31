// ============================================
// API: CONCIERGE BRIEF WEBHOOK
// ============================================
// POST /api/webhooks/concierge
// Receives structured planning briefs from the Travel2Egypt AI Concierge.
//
// Auth:        HMAC-SHA256, X-Autoura-Signature: t=<unix>,v1=<hex>  (see lib/concierge-webhook-auth.ts)
//              signed with the brand's OWN secret (lib/website-webhook-auth.ts,
//              migration 551). The brand is the one whose secret verified the
//              request; a body naming another brand is refused. The old shared
//              secret still verifies during the changeover, until retired.
// Idempotency: UNIQUE(conversation_id, brief_revision)             (see lib/concierge-brief-intake.ts)
// Schema/map:  lib/concierge-brief-schema.ts
//
// Tenant: briefs are written tenant-scoped. Routing (lib/concierge-brand-routing):
//         payload `brand` -> concierge_brand_mappings (unmapped brand = 422);
//         no brand -> CONCIERGE_WEBHOOK_TENANT_ID env, else the first tenant
//         (legacy v1 path, owner decision: default-tenant-via-env). The
//         resolved tenant must have tenant_features.concierge_enabled=true
//         (403 otherwise) — the concierge is a per-tenant add-on.
//
// Dry-run: send header `X-Autoura-Dry-Run: true` (or ?dry_run=1) to verify
//          signature + validate + preview the mapping WITHOUT writing.
//
// NOTE (v1): durable rate limiting is intentionally NOT applied here. For one
// trusted, HMAC-authenticated concierge source we rely on platform protection.
// ============================================

import { NextRequest, NextResponse } from 'next/server'
import { notifyTeam, bellSnippet } from '@/lib/notifications'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  getConfiguredSecrets,
  signConciergePayload,
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  REQUEST_ID_HEADER,
  DRY_RUN_HEADER,
  DEFAULT_TOLERANCE_SECONDS,
} from '@/lib/concierge-webhook-auth'
import { verifyWebsiteWebhook, brandForRequest, sharedSecretRetiredForTenant, stampSecretUse } from '@/lib/website-webhook-auth'
import { validateBrief, mapBrief } from '@/lib/concierge-brief-schema'
import { resolveConciergeTenant, isConciergeEnabled } from '@/lib/concierge-brand-routing'
import { ingestBrief, type IngestOutcome } from '@/lib/concierge-brief-intake'
import { promoteBriefToThread } from '@/lib/concierge/promote-brief-to-thread'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Service-role client — webhooks have no user session (bypasses RLS).
// Lazy: module-scope construction crashes `next build` when env vars aren't
// present at build time (build-safe convention, see lib/supabase-server).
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

const STATUS_LABEL: Record<IngestOutcome, string> = {
  received: 'received',
  updated: 'updated',
  duplicate_ignored: 'duplicate_ignored',
  older_revision_filed: 'older_revision_filed',
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get(REQUEST_ID_HEADER) || null

  // 1. Raw body — MUST be read before JSON parsing; HMAC is over raw bytes.
  const rawBody = await request.text()

  // 2. Signature verification (HMAC-SHA256, dual-secret, replay window).
  //    Each brand's own secret first; the shared one only during the changeover.
  let verify
  try {
    verify = await verifyWebsiteWebhook(getSupabase(), {
      rawBody,
      signatureHeader: request.headers.get(SIGNATURE_HEADER),
      timestampHeader: request.headers.get(TIMESTAMP_HEADER),
    })
  } catch (err) {
    console.error('[concierge] secrets could not be read', { requestId, error: (err as Error).message })
    return json({ success: false, error: 'The request could not be verified. Safe to retry.' }, 500)
  }
  if (!verify.ok) {
    // Server misconfig (no secret) is our fault -> 500; everything else -> 401.
    const status = verify.code === 'no_secret_configured' ? 500 : 401
    console.warn('[concierge] signature rejected', { requestId, code: verify.code })
    return json({ success: false, error: verify.message, code: verify.code }, status)
  }

  // 3. Parse JSON.
  let parsed: unknown
  try {
    parsed = JSON.parse(rawBody)
  } catch {
    return json({ success: false, error: 'Request body is not valid JSON.' }, 400)
  }

  // 4. Validate.
  const validation = validateBrief(parsed)
  if (!validation.ok) {
    return json(
      { success: false, error: 'Payload failed validation.', field: validation.errors[0]?.field, errors: validation.errors },
      422
    )
  }

  // 4b. Whose request this is: the brand of the secret that verified it,
  //     never the body's word alone (migration 551).
  const decided = await brandForRequest(getSupabase(), verify, validation.payload.brand)
  if (!decided.ok) {
    console.warn('[concierge] brand rejected', { requestId, code: decided.code, secret_used: verify.secretUsed })
    return json({ success: false, error: decided.message, code: decided.code }, decided.status)
  }

  const mapped = mapBrief(validation.payload)
  // A brief signed with a brand's secret but naming no brand is that brand's.
  if (decided.brand && !mapped.briefRow.brand) (mapped.briefRow as Record<string, unknown>).brand = decided.brand

  console.log('[concierge] brief received', {
    requestId,
    conversation_id: validation.payload.conversation_id,
    session_id: validation.payload.session_id,
    brief_revision: mapped.briefRevision,
    brand: mapped.briefRow.brand ?? null,
    secret_used: verify.secretUsed,
    actionable: mapped.isActionable,
  })

  // 5. Route to a tenant (brand mapping, else env/first-tenant legacy path)
  //    and enforce the per-tenant concierge switch. Runs before dry-run so a
  //    dry-run previews the real outcome; reads only, no writes.
  const routing = await resolveConciergeTenant(getSupabase(), decided.brand)
  if (!routing.ok) {
    const status = routing.code === 'no_tenant' ? 500 : 422
    console.warn('[concierge] routing rejected', { requestId, code: routing.code, brand: mapped.briefRow.brand ?? null })
    return json({ success: false, error: routing.message, code: routing.code }, status)
  }
  // The old no-brand path (shared secret, CONCIERGE_WEBHOOK_TENANT_ID) is
  // closed for a company whose brand has retired the shared secret.
  if (verify.via === 'shared' && routing.via === 'env' && await sharedSecretRetiredForTenant(getSupabase(), routing.tenantId)) {
    console.warn('[concierge] shared secret retired for the receiving company', { requestId, tenant_id: routing.tenantId })
    return json(
      { success: false, error: 'The shared secret is no longer accepted for the receiving company. Sign with the brand’s own secret.', code: 'shared_secret_retired' },
      401
    )
  }
  if (!(await isConciergeEnabled(getSupabase(), routing.tenantId))) {
    console.warn('[concierge] tenant has concierge disabled', { requestId, tenant_id: routing.tenantId, via: routing.via })
    return json(
      { success: false, error: 'The concierge feature is not enabled for the receiving tenant.', code: 'concierge_disabled' },
      403
    )
  }
  const tenantId = routing.tenantId

  // 6. Dry-run: stop here, no DB writes.
  const dryRun =
    request.headers.get(DRY_RUN_HEADER) === 'true' ||
    new URL(request.url).searchParams.get('dry_run') === '1'

  if (dryRun) {
    const { full_transcript, ...briefColumns } = mapped.briefRow as Record<string, unknown>
    return json(
      {
        success: true,
        dry_run: true,
        signature: { valid: true, secret_used: verify.secretUsed },
        validation: { ok: true },
        routing: {
          brand: routing.brand,
          tenant_id: routing.tenantId,
          via: routing.via,
          concierge_enabled: true,
        },
        would: {
          action: validation.payload.is_update ? 'update_or_file_revision' : 'create_or_replace_current',
          brief_revision: mapped.briefRevision,
          review_status: 'needs_review',
        },
        mapping_preview: {
          client: mapped.client,
          preferences: mapped.preferences,
          note_present: !!mapped.note,
          flags: mapped.flags,
          is_actionable: mapped.isActionable,
          transcript_messages: Array.isArray(full_transcript) ? full_transcript.length : 0,
          brief_columns: briefColumns,
        },
      },
      200
    )
  }

  await stampSecretUse(getSupabase(), routing.brand, verify.secretUsed)

  // 7. Ingest (idempotent upsert + revision history).
  try {
    const result = await ingestBrief(mapped, { requestId, rawPayload: validation.payload }, getSupabase(), tenantId)

    // Promote the brief into a Copilot thread so operators see it in the inbox
    // alongside WhatsApp/email. Only on a new or updated brief (not a duplicate
    // replay / older revision). NON-FATAL: a promotion failure must never fail
    // the webhook — the brief is already durably stored.
    let threadId: string | null = null
    if (result.outcome === 'received' || result.outcome === 'updated') {
      try {
        const promotion = await promoteBriefToThread(result.briefId, tenantId, getSupabase())
        threadId = promotion.threadId
      } catch (promoteErr: any) {
        console.warn('[concierge] promote-to-thread failed (non-fatal)', {
          requestId,
          brief_id: result.briefId,
          error: promoteErr?.message,
        })
      }
    }

    // The bell, for everyone on the team (operator, 2026-09-24). A revision
    // re-opens the lead, so it re-announces it (same item, back to unread).
    // Best-effort: the brief is already stored.
    if (result.outcome === 'received' || result.outcome === 'updated') {
      try {
        const who = mapped.briefRow.visitor_name ? String(mapped.briefRow.visitor_name) : 'a visitor'
        const where = Array.isArray(mapped.briefRow.destinations) ? mapped.briefRow.destinations.join(', ') : ''
        await notifyTeam({
          tenant_id: tenantId,
          dedupe_key: `concierge:${result.briefId}`,
          type: 'concierge_lead',
          title: result.outcome === 'received'
            ? `New concierge lead from ${who}`
            : `Concierge lead updated: ${who}`,
          message: bellSnippet(
            (mapped.briefRow.brief_summary as string | null | undefined) || where
          ),
          link: '/concierge-briefs',
        })
      } catch (notifyErr) {
        console.warn('[concierge] bell notification failed (non-fatal)', {
          requestId,
          brief_id: result.briefId,
          error: (notifyErr as Error).message,
        })
      }
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || ''
    return json(
      {
        success: true,
        data: {
          brief_id: result.briefId,
          conversation_id: result.conversationId,
          brief_revision: result.briefRevision,
          status: STATUS_LABEL[result.outcome],
          review_status: result.reviewStatus,
          client_id: result.clientId,
          thread_id: threadId,
          record_url: result.clientId && appUrl ? `${appUrl}/clients/${result.clientId}` : null,
        },
      },
      result.httpStatus
    )
  } catch (error: any) {
    console.error('[concierge] ingestion failed', { requestId, error: error?.message })
    return json({ success: false, error: 'Autoura failed to store the brief. Safe to retry.' }, 500)
  }
}

// ============================================
// GET — health + canonicalization recipe + reproducible test vector
// ============================================
// The test vector lets the concierge confirm its signer produces the same
// digest as Autoura, using a FIXED published test secret (not the real one).
export async function GET(request: NextRequest) {
  const TEST_SECRET = 'whsec_test_concierge_autoura'
  const TEST_TIMESTAMP = 1735732800 // 2025-01-01T12:00:00Z (fixed)
  const TEST_BODY = '{"conversation_id":"test-conversation","brief_revision":1}'
  const expected = signConciergePayload(TEST_SECRET, TEST_TIMESTAMP, TEST_BODY)

  return json(
    {
      endpoint: 'Concierge Brief Webhook',
      status: 'active',
      method: 'POST',
      url: `${process.env.NEXT_PUBLIC_APP_URL || ''}/api/webhooks/concierge`,
      signature: {
        header: `${SIGNATURE_HEADER}: t=<unix>,v1=<hexdigest>`,
        companion_header: `${TIMESTAMP_HEADER}: <unix>`,
        request_id_header: REQUEST_ID_HEADER,
        signed_content: '`${t}.${rawBody}`',
        algorithm: 'HMAC-SHA256, lowercase hex',
        tolerance_seconds: DEFAULT_TOLERANCE_SECONDS,
        per_brand_secret: 'Each brand signs with its own secret (created in super-admin). The request is filed for the brand whose secret verified it; a body naming another brand -> 403 `brand_mismatch`. After a rotation the previous secret is accepted for 24 hours.',
        shared_secret: 'Legacy: CONCIERGE_WEBHOOK_SECRET (and _PREVIOUS) is still accepted for a brand until it is retired for that brand -> 401 `shared_secret_retired` afterwards.',
      },
      // Count only — never leaks secret values. The shared (legacy) secrets in env.
      secrets_configured: getConfiguredSecrets().length,
      routing: {
        brand_field:
          'Optional payload field `brand` (string, <=64 chars, case-insensitive). Routes the brief to the tenant mapped in concierge_brand_mappings (super-admin managed). Unmapped or deactivated brand -> 422.',
        fallback:
          'No brand -> the brand of the secret that signed the request; on the shared secret, CONCIERGE_WEBHOOK_TENANT_ID env, else refused.',
        feature_gate:
          'The resolved tenant must have the concierge feature enabled (tenant_features.concierge_enabled, toggled in super-admin) -> 403 `concierge_disabled` otherwise.',
      },
      test_vector: {
        secret: TEST_SECRET,
        timestamp: TEST_TIMESTAMP,
        body: TEST_BODY,
        expected_signature_header: `t=${TEST_TIMESTAMP},v1=${expected}`,
      },
      dry_run: `Send ${DRY_RUN_HEADER}: true (or ?dry_run=1) to verify signing + preview mapping without writing.`,
    },
    200
  )
}
