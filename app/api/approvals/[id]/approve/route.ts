// Approve an agent's proposal (docs/integrations/APPROVAL-QUEUE.md): the app
// does exactly what was proposed, as you, after checking you could do it
// yourself and that the record hasn't changed. Body: { channel?, allow_incomplete?, note? }.
import { NextRequest } from 'next/server'
import { sendGuard } from '@/lib/send-guard'
import { approveIntent, channelOf, checkDecidable } from '@/lib/approvals/decide'
import { approvalSession, respond } from '@/lib/approvals/session'

type Ctx = { params: Promise<{ id: string }> }

export async function POST(request: NextRequest, { params }: Ctx) {
  const s = await approvalSession(request)
  if (!s.ok) return s.res
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const ready = await checkDecidable(s.store, s.person, id)
  if (!ready.ok) return respond(ready.outcome)
  // A quote goes out from the company's own email or WhatsApp: the same
  // per-person and per-company limits as the Send buttons.
  if (ready.intent.kind === 'quote.send') {
    const channel = body.channel === 'whatsapp' || body.channel === 'email' ? body.channel : channelOf(ready.intent)
    const limited = await sendGuard(channel === 'email' ? 'email' : 'messaging')
    if (limited) return limited
  }
  const outcome = await approveIntent(s.store, s.run, s.person, ready.intent, body)
  await s.settled()
  return respond(outcome)
}
