import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { messagesDenied } from '@/lib/api-role-gate'
import { requireAuth } from '@/lib/supabase-server'
import { latestReplyText } from '@/lib/email/translate-email'

// GET /api/rate-requests/[id]/reply?message=<gmail message id> — one answer to
// a rate request, for "Read into rates": its new text (without the quoted
// request) and the names of its files. Read with the person's own rights.
// The files themselves come from /api/email/attachments.

interface StoredFile { filename?: string; mimeType?: string; size?: number }

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const closed = messagesDenied(auth.role)
  if (closed) return closed
  const { supabase, tenant_id } = auth
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })
  const { id } = await params
  const messageId = request.nextUrl.searchParams.get('message') ?? ''

  const { data: req } = await supabase.from('rate_requests').select('id, kind, supplier_id, supplier_name, reference, replies')
    .eq('id', id).eq('tenant_id', tenant_id).maybeSingle()
  const reply = (Array.isArray(req?.replies) ? req.replies as Array<{ message_id?: string; snippet?: string }> : []).find(r => r.message_id === messageId)
  if (!req || !messageId || !reply) return NextResponse.json({ success: false, error: msg('That reply is no longer on this rate request') }, { status: 404 })

  const { data: mail } = await supabase.from('email_messages').select('id, body_text, attachments')
    .eq('tenant_id', tenant_id).eq('gmail_message_id', messageId).limit(1).maybeSingle()
  const files = (Array.isArray(mail?.attachments) ? mail.attachments : []) as StoredFile[]
  return NextResponse.json({
    success: true,
    data: {
      request_id: req.id, kind: req.kind, supplier_id: req.supplier_id, supplier_name: req.supplier_name, reference: req.reference,
      email_id: mail?.id ?? null,
      text: latestReplyText(mail?.body_text?.trim() || reply.snippet || '').text,
      files: files.map((f, index) => ({ index, name: f.filename ?? 'file', type: (f.mimeType ?? '').split(';')[0].toLowerCase() })),
    },
  })
}
