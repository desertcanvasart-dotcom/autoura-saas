// ============================================
// API: WEBSITE CHAT WEBHOOK
// ============================================
// POST /api/webhooks/website-chat
// The website's concierge chat, from the moment the visitor leaves an email or
// a phone number (docs/integrations/WEBSITE-CHAT.md, migration 565). The site
// sends what was said and asks, in the same call, who answers now and what the
// team wrote. It calls after each message, and every few seconds while the
// chat is on the visitor's screen.
//
// Auth, brand and company: as /api/webhooks/concierge, the concierge switch
// included. Dry-run checks all of it and writes nothing.
// ============================================

import { after, NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { notifyTeam } from '@/lib/notifications'
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, REQUEST_ID_HEADER, DRY_RUN_HEADER } from '@/lib/concierge-webhook-auth'
import { verifyWebsiteWebhook, brandForRequest, stampSecretUse } from '@/lib/website-webhook-auth'
import { resolveConciergeTenant, isConciergeEnabled } from '@/lib/concierge-brand-routing'
import { readSiteChat } from '@/lib/website-chat/payload'
import { recordSiteChat } from '@/lib/website-chat/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200) => NextResponse.json(body, { status })

export async function POST(request: NextRequest) {
  const requestId = request.headers.get(REQUEST_ID_HEADER) || null
  // The HMAC is over the raw bytes: read them before parsing.
  const rawBody = await request.text()
  try {
    const db = createAdminClient()
    const verify = await verifyWebsiteWebhook(db, {
      rawBody, signatureHeader: request.headers.get(SIGNATURE_HEADER), timestampHeader: request.headers.get(TIMESTAMP_HEADER),
    })
    if (!verify.ok) {
      console.warn('[website chat] signature rejected', { requestId, code: verify.code })
      return json({ success: false, error: verify.message, code: verify.code }, verify.code === 'no_secret_configured' ? 500 : 401)
    }
    let body: unknown
    try { body = JSON.parse(rawBody) } catch { return json({ success: false, error: 'Request body is not valid JSON.' }, 400) }
    const read = readSiteChat(body)
    if (!read.ok) return json({ success: false, error: read.error }, 422)

    const decided = await brandForRequest(db, verify, read.chat.brand)
    if (!decided.ok) {
      console.warn('[website chat] brand rejected', { requestId, code: decided.code })
      return json({ success: false, error: decided.message, code: decided.code }, decided.status)
    }
    // A new door: a site that names no brand is not guessed at.
    if (!decided.brand) return json({ success: false, error: 'brand is required.', code: 'unknown_brand' }, 422)
    const routing = await resolveConciergeTenant(db, decided.brand)
    if (!routing.ok) return json({ success: false, error: routing.message, code: routing.code }, routing.code === 'no_tenant' ? 500 : 422)
    const allowed = isConciergeEnabled(db, routing.tenantId)
    const off = () => json({ success: false, error: 'The concierge is not switched on for this company.', code: 'concierge_disabled' }, 403)
    if (request.headers.get(DRY_RUN_HEADER) === 'true') return !(await allowed) ? off() : json({ success: true, dry_run: true, data: { tenant_id: routing.tenantId, brand: decided.brand } })

    // Not on every look for news: it is only a date for the super admin.
    const brand = decided.brand
    const data = await recordSiteChat(db as never, routing.tenantId, brand, read.chat, { notify: notifyTeam, later: work => after(work), allowed })
    if (!data) return off()
    if (read.chat.messages.length) after(() => stampSecretUse(db, brand, verify.secretUsed))
    return json({ success: true, data })
  } catch (err) {
    console.error('[website chat] failed', { requestId, error: err instanceof Error ? err.message : err })
    return json({ success: false, error: 'The chat could not be saved. Safe to retry.' }, 500)
  }
}
