import { NextRequest, NextResponse } from 'next/server'
import { previewResponse } from '@/lib/email/email-preview'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { sendMail } from '@/lib/email-send'
import { resolveSender } from '@/lib/tenant-email-domain'
import { messageEmailHtml } from '@/lib/supplier-reply-link'
import { senderFor } from '@/lib/rate-requests/server'
import { reminderBody } from '@/lib/rate-requests/send'
import { replyDueAt } from '@/lib/rate-requests/core'

// POST /api/rate-requests/[id]/remind — email the supplier a short follow-up
// on the same subject (so its reference still matches the reply), and give
// them a new reply time.

async function handle({ params }: { params: Promise<{ id: string }> }, preview: boolean) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { tenant_id, user, role } = auth as typeof auth & { role?: string }
  if (!tenant_id) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })
  const denied = roleDenied(role, 'staff')
  if (denied) return denied
  const { id } = await params

  const db = adminDb()
  const { data: req } = await db.from('rate_requests')
    .select('id, status, recipient_email, subject, body, itinerary_id')
    .eq('id', id).eq('tenant_id', tenant_id).maybeSingle()
  if (!req) return NextResponse.json({ success: false, error: 'Rate request not found' }, { status: 404 })
  if (req.status !== 'sent' && req.status !== 'no_reply') {
    return NextResponse.json({ success: false, error: 'Only a request still waiting for an answer can be reminded' }, { status: 409 })
  }

  const who = await senderFor(db, tenant_id, user ?? null)
  const subject = /^re:/i.test(req.subject as string) ? (req.subject as string) : `Re: ${req.subject}`
  const mail = { to: req.recipient_email as string, subject, html: messageEmailHtml(reminderBody(req.body as string)) }
  if (preview) return previewResponse(mail)
  const sent = await sendMail({
    ...mail,
    from: resolveSender((who.tenant ?? {}) as Parameters<typeof resolveSender>[0], process.env.RESEND_FROM_EMAIL || '').from,
    ...(who.replyTo ? { replyTo: who.replyTo } : {}),
  })
  if (!sent.success) {
    return NextResponse.json({ success: false, error: sent.suppressed ? 'That address bounced before: check it on the rate' : `Email not sent: ${sent.error ?? 'unknown error'}` }, { status: 502 })
  }

  const { data: it } = await db.from('itineraries').select('start_date').eq('id', req.itinerary_id as string).maybeSingle()
  const now = new Date()
  await db.from('rate_requests').update({
    status: 'sent',
    reminded_at: now.toISOString(),
    reply_due_at: replyDueAt(now, (it?.start_date as string | null) ?? null).toISOString(),
    no_reply_notified_at: null,
    updated_at: now.toISOString(),
  }).eq('id', id).eq('tenant_id', tenant_id)
  return NextResponse.json({ success: true, reminded: req.recipient_email })
}

export async function POST(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(ctx, false)
}

/** The same email, not sent (lib/email/email-preview). */
export async function PUT(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(ctx, true)
}
