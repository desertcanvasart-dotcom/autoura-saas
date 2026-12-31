// ============================================
// POST /api/trip-plans/[id]/send — send the plan to the customer
// ============================================
// { channel: 'whatsapp' | 'email' | 'link', parts: 'page' | 'pdf' | 'both',
//   to, note }. 'link' only makes the page link, to copy. Each sending is
// kept with the plan as it was (lib/trip-plans/send-server.ts).

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { gate, bad } from '@/lib/trip-plans/server'
import { readSendRequest } from '@/lib/trip-plans/send'
import { previewResponse } from '@/lib/email/email-preview'
import { sendPlan } from '@/lib/trip-plans/send-server'

export const dynamic = 'force-dynamic'

async function handle(request: NextRequest, { params }: { params: Promise<{ id: string }> }, preview: boolean) {
  const g = await gate(true)
  if (!g.ok) return g.res
  const { id } = await params
  const { req, error } = readSendRequest(await request.json().catch(() => null))
  if (!req) return bad(error ?? msg('Nothing was sent'))
  if (preview && req.channel !== 'email') return bad(msg('Only the email has a preview'))
  const appBase = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin
  const out = await sendPlan(g.db, { tenantId: g.tenantId, userId: g.userId, planId: id, req, appBase, preview })
  if (!out.ok) return bad(out.error, out.status)
  if ('preview' in out) return previewResponse(out.preview)
  return NextResponse.json({ success: true, pageUrl: out.pageUrl, warning: out.warning ?? null, sendId: out.send.id })
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(request, ctx, false)
}

/** The same email, not sent (lib/email/email-preview). */
export async function PUT(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(request, ctx, true)
}
