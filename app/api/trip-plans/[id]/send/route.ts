// ============================================
// POST /api/trip-plans/[id]/send — send the plan to the customer
// ============================================
// { channel: 'whatsapp' | 'email' | 'link', parts: 'page' | 'pdf' | 'both',
//   to, note }. 'link' only makes the page link, to copy. Each sending is
// kept with the plan as it was (lib/trip-plans/send-server.ts).

import { NextRequest, NextResponse } from 'next/server'
import { gate, bad } from '@/lib/trip-plans/server'
import { readSendRequest } from '@/lib/trip-plans/send'
import { sendPlan } from '@/lib/trip-plans/send-server'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await gate(true)
  if (!g.ok) return g.res
  const { id } = await params
  const { req, error } = readSendRequest(await request.json().catch(() => null))
  if (!req) return bad(error ?? 'Nothing was sent')
  const appBase = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin
  const out = await sendPlan(g.db, { tenantId: g.tenantId, userId: g.userId, planId: id, req, appBase })
  if (!out.ok) return bad(out.error, out.status)
  return NextResponse.json({ success: true, pageUrl: out.pageUrl, warning: out.warning ?? null, sendId: out.send.id })
}
