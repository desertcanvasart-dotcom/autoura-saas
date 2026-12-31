import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { previewResponse } from '@/lib/email/email-preview'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { followUp } from '@/lib/rate-requests/send'

// POST /api/rate-requests/[id]/remind — email the supplier a short follow-up
// on the same subject (so its reference still matches the reply), and give
// them a new reply time.

async function handle({ params }: { params: Promise<{ id: string }> }, preview: boolean) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { tenant_id, user, role } = auth as typeof auth & { role?: string }
  if (!tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })
  const denied = roleDenied(role, 'staff')
  if (denied) return denied
  const { id } = await params

  const ready = await followUp(adminDb(), tenant_id, user ?? null, id)
  if (!ready.ok) return NextResponse.json({ success: false, error: ready.error }, { status: ready.status })
  if (preview) return previewResponse(ready.email)
  const sent = await ready.send()
  if (!sent.ok) return NextResponse.json({ success: false, error: sent.error }, { status: sent.status })
  return NextResponse.json({ success: true, reminded: sent.emailed })
}

export async function POST(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(ctx, false)
}

/** The same email, not sent (lib/email/email-preview). */
export async function PUT(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(ctx, true)
}
