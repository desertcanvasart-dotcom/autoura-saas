// ============================================
// GET /api/v1/conversations/<id>/messages — messages:read
// ============================================
// One inbox conversation (unified_conversations) can hold a WhatsApp thread
// and email. This returns both, newest first, with the words and who sent
// them. Never Twilio metadata, media storage paths, BCC lists, labels or the
// raw HTML; who on the team sent an outbound message is not returned either.

import type { PoolClient } from 'pg'
import type { AgentContext, HandlerResult } from './db'
import { fail } from './http'
import { isUuid } from './queries'
import { MAX_PAGE } from './resources'

export async function conversationMessages(tx: PoolClient, ctx: AgentContext, id: string, url: URL): Promise<HandlerResult> {
  if (!isUuid(id)) return fail(400, 'bad_id', 'The conversation id is a UUID.')
  const before = url.searchParams.get('before')
  if (before && Number.isNaN(Date.parse(before))) return fail(400, 'bad_before', 'before is an ISO date-time.')
  const n = Number(url.searchParams.get('limit') ?? 50)
  const limit = Number.isFinite(n) ? Math.min(Math.max(Math.trunc(n), 1), MAX_PAGE) : 50

  const { rows: convs } = await tx.query<{ whatsapp_conversation_id: string | null }>(
    'select whatsapp_conversation_id from public.unified_conversations where id = $1 and tenant_id = $2', [id, ctx.tenantId])
  if (!convs[0]) return fail(404, 'not_found', 'No such conversation in this company.')

  const { rows } = await tx.query(
    `select * from (
       select m.id, 'whatsapp' as channel, m.direction, coalesce(m.message_body, m.message_text) as body, null::text as subject,
              null::text as from_email, null::text as to_email, m.media_type, m.status, m.sent_at
         from public.whatsapp_messages m
        where $1::uuid is not null and m.conversation_id = $1 and m.tenant_id = $2
       union all
       select e.id, 'email', e.direction, coalesce(e.body_text, e.snippet), e.subject,
              coalesce(e.from_email, e.from_address), e.to_email, null, null, coalesce(e.sent_at, e.received_at)
         from public.email_messages e
        where e.unified_conversation_id = $3 and e.tenant_id = $2
     ) x
     where ($4::timestamptz is null or x.sent_at < $4::timestamptz)
     order by x.sent_at desc nulls last, x.id desc
     limit $5`,
    [convs[0].whatsapp_conversation_id, ctx.tenantId, id, before, limit + 1],
  )
  const more = rows.length > limit
  const page = rows.slice(0, limit)
  const last = page[page.length - 1]
  return {
    status: 200,
    body: { data: page, next_before: more && last?.sent_at ? new Date(last.sent_at).toISOString() : null },
    recordIds: [id],
  }
}
