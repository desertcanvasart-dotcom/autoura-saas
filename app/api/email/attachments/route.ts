import { NextRequest, NextResponse } from 'next/server'
import type { gmail_v1 } from 'googleapis'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { costsDenied } from '@/lib/api-role-gate'
import { gmailForTokens, type MailboxTokens } from '@/lib/gmail-mailbox'
import { messageAttachments } from '@/lib/email/message-body'
import { matchAttachment, canViewInBrowser, type StoredAttachment } from '@/lib/email/stored-attachment'
import { attachmentNameParams } from '@/lib/email/mime-header'

// GET /api/email/attachments?messageId=<email_messages.id>&index=<n>[&view=1]
// A file of an email shown in Conversations (lib/email/stored-attachment).
//
// The message is read with the session's own rights (row-level security: the
// person must be able to see it), then the file is fetched from whichever of
// the company's connected mailboxes holds the message.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from(table: string): any }

const status = (e: unknown): number | undefined => {
  const c = (e as { code?: unknown; status?: unknown })?.code ?? (e as { status?: unknown })?.status
  return typeof c === 'number' ? c : Number(c) || undefined
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth()
    if (auth.error !== null || !auth.supabase || !auth.tenant_id) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status || 401 })
    }
    // The file may be a passport page or a supplier's price list.
    const hidden = costsDenied(auth.role)
    if (hidden) return hidden
    const tenantId = auth.tenant_id
    const params = request.nextUrl.searchParams
    const messageId = params.get('messageId')
    const index = Number.parseInt(params.get('index') ?? '', 10)
    if (!messageId || !Number.isInteger(index) || index < 0) {
      return NextResponse.json({ error: 'messageId and index are required' }, { status: 400 })
    }

    const { data: row } = await (auth.supabase as unknown as Db)
      .from('email_messages')
      .select('id, tenant_id, gmail_message_id, attachments')
      .eq('id', messageId)
      .eq('tenant_id', tenantId)
      .maybeSingle()
    const stored = (Array.isArray(row?.attachments) ? row.attachments : []) as StoredAttachment[]
    if (!row?.gmail_message_id || !stored[index]) {
      return NextResponse.json({ error: 'Attachment not found' }, { status: 404 })
    }

    // The company's mailboxes, the person's own first.
    const admin = createAdminClient() as unknown as Db
    const { data: boxes } = await admin
      .from('gmail_tokens')
      .select('user_id, access_token, refresh_token, token_expiry, email')
      .eq('tenant_id', tenantId)
    const ordered = ((boxes ?? []) as Array<MailboxTokens & { user_id: string }>)
      .sort((a, b) => Number(b.user_id === auth.user!.id) - Number(a.user_id === auth.user!.id))
    if (ordered.length === 0) {
      return NextResponse.json({ error: 'No mailbox is connected. Connect Gmail in Settings → Email.' }, { status: 409 })
    }

    for (const box of ordered) {
      let gmail: gmail_v1.Gmail
      try {
        gmail = await gmailForTokens(admin, box, { userId: box.user_id, tenantId })
      } catch {
        continue // this mailbox's connection has lapsed: another may hold the message
      }
      let message: gmail_v1.Schema$Message
      try {
        message = (await gmail.users.messages.get({ userId: 'me', id: row.gmail_message_id, format: 'full' })).data
      } catch (e) {
        const code = status(e)
        if (code === 404 || code === 400 || code === 401 || code === 403) continue // not in this mailbox
        throw e
      }
      const part = matchAttachment(stored, index, messageAttachments(message.payload))
      if (!part) continue
      const { data } = await gmail.users.messages.attachments.get({ userId: 'me', messageId: row.gmail_message_id, id: part.id })
      if (!data.data) continue
      const bytes = Buffer.from(data.data, 'base64url')
      const inline = params.get('view') === '1' && canViewInBrowser(part.mimeType)
      return new NextResponse(new Uint8Array(bytes), {
        headers: {
          // Only types a browser shows safely are sent as themselves.
          'Content-Type': inline ? part.mimeType.split(';')[0] : 'application/octet-stream',
          'Content-Disposition': `${inline ? 'inline' : 'attachment'}; ${attachmentNameParams(part.filename).disposition}`,
          'Content-Length': String(bytes.length),
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, no-store',
        },
      })
    }

    return NextResponse.json(
      { error: 'This email is no longer in a connected mailbox (deleted in Gmail, or its mailbox was disconnected).' },
      { status: 404 },
    )
  } catch (err) {
    console.error('Conversation attachment error:', (err as Error)?.message || err)
    return NextResponse.json({ error: 'Could not fetch the attachment' }, { status: 500 })
  }
}
