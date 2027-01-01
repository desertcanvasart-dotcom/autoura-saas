// Settings › Agents: revoke one token. Takes effect on the agent's next call.
import { msg } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import { agentAdmin, bad } from '@/lib/agents/admin'

export const dynamic = 'force-dynamic'

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string; tokenId: string }> }) {
  const ctx = await agentAdmin()
  if (ctx instanceof NextResponse) return ctx
  const { id, tokenId } = await params
  const { data, error } = await ctx.db.from('agent_tokens').update({ revoked_at: new Date().toISOString() })
    .eq('id', tokenId).eq('agent_id', id).eq('tenant_id', ctx.tenantId).is('revoked_at', null).select('id').maybeSingle()
  if (error) return bad(error.message, 500)
  if (!data) return bad(msg('No such live token.'), 404)
  return NextResponse.json({ success: true })
}
