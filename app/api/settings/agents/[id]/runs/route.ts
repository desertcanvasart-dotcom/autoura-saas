// Settings › AI agents: an agent's last 30 runs in Autoura (RUNNING-AGENTS.md, stage C).
import { NextResponse } from 'next/server'
import { agentAdmin, bad } from '@/lib/agents/admin'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await agentAdmin()
  if (ctx instanceof NextResponse) return ctx
  const { id } = await params
  const { data, error } = await ctx.db.from('agent_task_runs')
    .select('id, task_id, trigger, status, model, steps, input_tokens, output_tokens, summary, error, started_at, ended_at')
    .eq('tenant_id', ctx.tenantId).eq('agent_id', id).order('started_at', { ascending: false }).limit(30)
  if (error) return bad(error.message, 500)
  const rows = (data ?? []) as Array<{ task_id: string | null; steps: unknown }>
  const taskIds = [...new Set(rows.map(r => r.task_id).filter((x): x is string => Boolean(x)))]
  const { data: tasks } = taskIds.length
    ? await ctx.db.from('tasks').select('id, title').eq('tenant_id', ctx.tenantId).in('id', taskIds)
    : { data: [] }
  const title = new Map(((tasks ?? []) as Array<{ id: string; title: string }>).map(t => [t.id, t.title]))
  return NextResponse.json({
    success: true,
    data: { runs: rows.map(r => ({ ...r, task_title: r.task_id ? title.get(r.task_id) ?? null : null })) },
  })
}
