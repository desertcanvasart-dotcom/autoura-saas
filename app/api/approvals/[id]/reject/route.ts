// Reject an agent's proposal. Body: { note? } — the agent sees it.
import { NextRequest } from 'next/server'
import { checkDecidable, rejectIntent } from '@/lib/approvals/decide'
import { approvalSession, respond } from '@/lib/approvals/session'

type Ctx = { params: Promise<{ id: string }> }

export async function POST(request: NextRequest, { params }: Ctx) {
  const s = await approvalSession(request)
  if (!s.ok) return s.res
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const ready = await checkDecidable(s.store, s.person, id)
  if (!ready.ok) return respond(ready.outcome)
  const outcome = await rejectIntent(s.store, s.person, ready.intent, body)
  await s.settled()
  return respond(outcome)
}
