// ============================================
// API: WEBSITE ENQUIRY WEBHOOK
// ============================================
// POST /api/webhooks/website-lead
// A company's OWN website (travel2egypt-next's /api/lead) sends each enquiry
// form here, so it becomes a lead in the app — not only an email to an inbox
// the app does not read (operator, 2026-11-12). Filed by
// lib/publish/external-enquiry.ts, once per the site's reference.
//
// Auth:    HMAC (X-Autoura-Signature: t=<unix>,v1=<hex>,
//          lib/concierge-webhook-auth.ts), with the brand's OWN secret
//          (lib/website-webhook-auth.ts, migration 551). The old shared
//          secret still verifies during the changeover, until it is retired
//          for the brand.
// Routing: the brand of the secret that verified the request →
//          concierge_brand_mappings (lib/concierge-brand-routing). A body
//          naming another brand is refused; an unmapped brand is refused,
//          never guessed. The concierge add-on switch does NOT apply: this is
//          the company's own form, not the concierge.
// Dry-run: X-Autoura-Dry-Run: true (or ?dry_run=1) checks signature, payload
//          and routing without writing.
// ============================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { notifyTeam, bellSnippet } from '@/lib/notifications'
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, REQUEST_ID_HEADER, DRY_RUN_HEADER } from '@/lib/concierge-webhook-auth'
import { verifyWebsiteWebhook, brandForRequest, stampSecretUse } from '@/lib/website-webhook-auth'
import { resolveConciergeTenant } from '@/lib/concierge-brand-routing'
import { validateExternalEnquiry, recordExternalEnquiry } from '@/lib/publish/external-enquiry'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Service-role client — webhooks have no user session. Lazy: build-safe.
let _supabase: SupabaseClient | null = null
function getSupabase(): SupabaseClient {
  if (!_supabase) _supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  return _supabase
}

const json = (body: unknown, status: number) => NextResponse.json(body, { status })

export async function POST(request: NextRequest) {
  const requestId = request.headers.get(REQUEST_ID_HEADER) || null
  // The HMAC is over the raw bytes: read them before parsing.
  const rawBody = await request.text()

  let verify
  try {
    verify = await verifyWebsiteWebhook(getSupabase(), {
      rawBody,
      signatureHeader: request.headers.get(SIGNATURE_HEADER),
      timestampHeader: request.headers.get(TIMESTAMP_HEADER),
    })
  } catch (err) {
    console.error('[website lead] secrets could not be read', { requestId, error: (err as Error).message })
    return json({ success: false, error: 'The request could not be verified. Retry.' }, 500)
  }
  if (!verify.ok) {
    console.warn('[website lead] signature rejected', { requestId, code: verify.code })
    return json({ success: false, error: verify.message, code: verify.code }, verify.code === 'no_secret_configured' ? 500 : 401)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(rawBody)
  } catch {
    return json({ success: false, error: 'Request body is not valid JSON.' }, 400)
  }
  const v = validateExternalEnquiry(parsed)
  if (!v.ok) return json({ success: false, error: v.error, field: v.field }, 422)

  // The brand is the one whose secret verified the request — never the
  // body's word alone. On the shared secret (the changeover) the body still
  // names it, unless that brand has retired the shared secret.
  const decided = await brandForRequest(getSupabase(), verify, v.enquiry.brand)
  if (!decided.ok) {
    console.warn('[website lead] brand rejected', { requestId, code: decided.code, secret_used: verify.secretUsed })
    return json({ success: false, error: decided.message, code: decided.code }, decided.status)
  }

  const routing = await resolveConciergeTenant(getSupabase(), decided.brand)
  if (!routing.ok) {
    console.warn('[website lead] routing rejected', { requestId, code: routing.code, brand: v.enquiry.brand })
    return json({ success: false, error: routing.message, code: routing.code }, routing.code === 'no_tenant' ? 500 : 422)
  }

  const dryRun = request.headers.get(DRY_RUN_HEADER) === 'true' || new URL(request.url).searchParams.get('dry_run') === '1'
  if (dryRun) return json({ success: true, dry_run: true, signature: { valid: true, secret_used: verify.secretUsed }, data: { tenant_id: routing.tenantId, brand: decided.brand, reference: v.enquiry.reference } }, 200)

  await stampSecretUse(getSupabase(), decided.brand, verify.secretUsed)

  try {
    const result = await recordExternalEnquiry(getSupabase(), routing.tenantId, v.enquiry, {
      notify: input => notifyTeam({ ...input, message: bellSnippet(input.message) }),
    })
    console.log('[website lead]', result.status, { requestId, reference: v.enquiry.reference, tenant_id: routing.tenantId, brand: decided.brand, secret_used: verify.secretUsed })
    return json({
      success: true,
      data: { status: result.status, enquiry_id: result.enquiryId, client_id: result.clientId, reference: v.enquiry.reference },
    }, 200)
  } catch (err) {
    console.error('[website lead] could not file the enquiry', { requestId, reference: v.enquiry.reference, error: (err as Error).message })
    return json({ success: false, error: 'The enquiry could not be saved. Retry.' }, 500)
  }
}
