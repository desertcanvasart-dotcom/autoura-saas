import { msg } from '@/lib/i18n/core'
import { gmailReconnectResponse } from '@/lib/gmail-reconnect'
import { NextRequest, NextResponse } from 'next/server'
import { parseEmailMessage, fillMissingBodies } from '@/lib/gmail'
import { mailboxForSession } from '@/lib/gmail-mailbox'
import { emailThreadPeople } from '@/lib/inbox/who-replied'

// GET /api/gmail/threads?threadId=…
// Every message of one Gmail conversation, oldest first — what the inbox shows
// when an email is opened. Drafts are left out: a draft reply is opened from
// Drafts, not read as part of the conversation.
export async function GET(request: NextRequest) {
  try {
    const session = await mailboxForSession(request.nextUrl.searchParams.get('userId'))
    if (!session.ok) return session.response

    const threadId = request.nextUrl.searchParams.get('threadId')
    if (!threadId) return NextResponse.json({ error: 'threadId required' }, { status: 400 })

    const { data } = await session.gmail.users.threads.get({ userId: 'me', id: threadId, format: 'full' })
    for (const m of data.messages ?? []) await fillMissingBodies(session.gmail, m)
    const messages = (data.messages ?? [])
      .filter(m => !(m.labelIds ?? []).includes('DRAFT'))
      .sort((a, b) => Number(a.internalDate ?? 0) - Number(b.internalDate ?? 0))
      .map(m => parseEmailMessage(m))

    // The mailbox is shared, so Gmail's From is the same for everyone: who
    // really answered, and whose conversation it is, come from the app.
    const people = await emailThreadPeople(session.admin as never, session.tenantId, threadId, messages.map(m => m.id))

    return NextResponse.json({
      threadId,
      messages: messages.map(m => ({ ...m, sentBy: people.sentBy[m.id] ?? null })),
      conversationId: people.conversationId,
      assignedTo: people.assignedTo,
    })
  } catch (err) {
    const reconnect = gmailReconnectResponse(err)
    if (reconnect) return reconnect
    const e = err as { code?: number; message?: string }
    if (e?.code === 404) return NextResponse.json({ error: msg('Conversation not found') }, { status: 404 })
    console.error('Thread fetch error:', e?.message || err)
    return NextResponse.json({ error: e?.message || msg('Could not load the conversation') }, { status: 500 })
  }
}
