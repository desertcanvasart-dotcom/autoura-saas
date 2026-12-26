// ============================================
// API: SUPER ADMIN — A BRAND'S WEBSITE WEBHOOK SECRET (migration 551)
// ============================================
// Each brand signs the website webhooks with its own secret
// (lib/website-webhook-auth.ts). The Autoura team only.
//
//   GET   /api/super-admin/concierge-brands/secret
//         status per brand — whether it has a secret, whether the shared one
//         is still accepted, when each last verified. NEVER a secret.
//   POST  /api/super-admin/concierge-brands/secret   { brand_key }
//         create the brand's secret, or replace it. The response carries the
//         secret ONCE; it is stored sealed and cannot be shown again. After a
//         replacement the one before it stays valid for 24 hours.
//   PATCH /api/super-admin/concierge-brands/secret   { brand_key, shared_secret_allowed }
//         stop (or resume) accepting the old shared secret for that brand.
// ============================================

import { NextRequest, NextResponse } from 'next/server'
import { requireSuperAdmin } from '@/lib/super-admin'
import { issueBrandSecret, setSharedSecretAllowed, SECRETS_TABLE } from '@/lib/website-webhook-auth'
import { getConfiguredSecrets } from '@/lib/concierge-webhook-auth'
import { eventsKeyConfigured } from '@/lib/events/secrets'

// Never the ciphertext columns.
const STATUS_COLUMNS = 'brand_key, shared_secret_allowed, last_own_used_at, last_shared_used_at, previous_secret_expires_at, created_at, rotated_at'

export async function GET() {
  try {
    const auth = await requireSuperAdmin()
    if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (auth.adminClient! as any).from(SECRETS_TABLE).select(STATUS_COLUMNS)
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') {
        return NextResponse.json({ success: false, error: 'Run migration 551 (website webhook secrets) first.' }, { status: 503 })
      }
      throw error
    }
    return NextResponse.json({
      success: true,
      data: data ?? [],
      // Counts and yes/no only.
      shared_secrets_configured: getConfiguredSecrets().length,
      can_store_secrets: eventsKeyConfigured(),
    })
  } catch (error: unknown) {
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSuperAdmin()
    if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
    const body = await request.json().catch(() => ({}))
    const result = await issueBrandSecret(auth.adminClient!, { brandKey: body?.brand_key, actorId: auth.user!.id })
    if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: result.status })
    return NextResponse.json(
      { success: true, secret: result.secret, rotated: result.rotated, previous_valid_until: result.previousValidUntil },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error: unknown) {
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireSuperAdmin()
    if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
    const body = await request.json().catch(() => ({}))
    if (typeof body?.shared_secret_allowed !== 'boolean') {
      return NextResponse.json({ success: false, error: 'shared_secret_allowed must be true or false.' }, { status: 400 })
    }
    const result = await setSharedSecretAllowed(auth.adminClient!, { brandKey: body?.brand_key, allowed: body.shared_secret_allowed })
    if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: result.status })
    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 })
  }
}
