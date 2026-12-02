// An approved supplier request went from your own WhatsApp: the line becomes
// Requested (or a reminder is noted), and the proposal is done.
import { NextRequest } from 'next/server'
import { confirmSent } from '@/lib/approvals/decide'
import { approvalSession, respond } from '@/lib/approvals/session'

type Ctx = { params: Promise<{ id: string }> }

export async function POST(request: NextRequest, { params }: Ctx) {
  const s = await approvalSession(request)
  if (!s.ok) return s.res
  const { id } = await params
  return respond(await confirmSent(s.store, s.run, s.person, id))
}
