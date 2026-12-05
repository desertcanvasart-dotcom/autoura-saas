// Settings › Agents: an agent's last 100 calls to /api/v1.
import { NextResponse } from 'next/server'
import { agentAdmin, bad } from '@/lib/agents/admin'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await agentAdmin()
  if (ctx instanceof NextResponse) return ctx
  const { id } = await params
  const { data, error } = await ctx.db.from('agent_activity')
    .select('id, method, route, scope, status, record_ids, duration_ms, at')
    .eq('tenant_id', ctx.tenantId).eq('agent_id', id).order('at', { ascending: false }).limit(100)
  if (error) return bad(error.message, 500)
  return NextResponse.json({ success: true, data: { activity: data ?? [] } })
}
