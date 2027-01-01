// "Approve all for this task" (docs/plans/AGENT-RATE-REQUESTS.md, decision 5):
// an agent's rate requests and reminders for one task, approved together.
// Body: { task_id, ids }: the proposals the person saw, never "whatever is
// waiting now". PUT answers with every email, not sent; POST sends them one by
// one, each with all the checks of approving it alone.
import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { approveIntent, checkDecidable, previewIntent, type IntentRow } from '@/lib/approvals/decide'
import { approvalSession } from '@/lib/approvals/session'
import type { PreviewedEmail } from '@/lib/email/email-preview'

const TOGETHER = ['rate.request', 'rate.remind']
const MAX = 40

async function handle(request: NextRequest, preview: boolean) {
  const s = await approvalSession(request)
  if (!s.ok) return s.res
  const body = await request.json().catch(() => ({}))
  const ids = Array.isArray(body.ids) ? [...new Set((body.ids as unknown[]).filter((x): x is string => typeof x === 'string'))] : []
  if (!ids.length || ids.length > MAX || typeof body.task_id !== 'string') {
    return NextResponse.json({ success: false, error: `Say which task, and 1 to ${MAX} of its proposals` }, { status: 400 })
  }

  const emails: PreviewedEmail[] = []
  const failed: Array<{ id: string; what: string; error: string }> = []
  let sent = 0
  for (const id of ids) {
    const ready = await checkDecidable(s.store, s.person, id)
    const intent: IntentRow | null = ready.ok ? ready.intent : null
    if (!ready.ok || !intent || !TOGETHER.includes(intent.kind) || intent.task_id !== body.task_id) {
      failed.push({ id, what: 'A proposal', error: ready.ok ? msg('This one has to be approved on its own') : String(ready.outcome.body.error) })
      continue
    }
    const outcome = preview
      ? await previewIntent(s.store, s.run, s.person, intent, {})
      : await approveIntent(s.store, s.run, s.person, intent, {})
    if (outcome.status !== 200) failed.push({ id, what: String(intent.preview.what ?? 'A proposal'), error: String(outcome.body.error ?? 'Not sent') })
    else if (preview) emails.push(...(outcome.body.preview as PreviewedEmail[]))
    else sent++
  }
  if (preview) {
    return emails.length
      ? NextResponse.json({ success: true, preview: emails, failed })
      : NextResponse.json({ success: false, error: failed[0]?.error ?? msg('There is nothing to send') }, { status: 409 })
  }
  await s.settled()
  return NextResponse.json({ success: sent > 0, sent, failed, ...(sent ? {} : { error: failed[0]?.error ?? msg('Nothing was sent') }) }, { status: sent > 0 ? 200 : 409 })
}

export const POST = (request: NextRequest) => handle(request, false)
export const PUT = (request: NextRequest) => handle(request, true)
