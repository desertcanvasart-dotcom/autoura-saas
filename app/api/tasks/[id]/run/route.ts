// Run now (docs/integrations/RUNNING-AGENTS.md, stage A): a person starts the
// task's AI agent. The run works in the background; GET shows its progress.
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { msg } from '@/lib/i18n/core'
import { NextResponse, after } from 'next/server'
import { requireAuth, createAuthenticatedClient, adminDb } from '@/lib/supabase-server'
import { costsDenied, roleDenied } from '@/lib/api-role-gate'
import { startRun, executeRun } from '@/lib/agents/runtime/run'
import { ringHandBack } from '@/lib/agents/runtime/bell'

const RUN_COLS = 'id, agent_id, trigger, status, model, steps, input_tokens, output_tokens, summary, error, started_at, ended_at'

/** The task as the signed-in person sees it (row security), or null. */
async function visibleTask(id: string): Promise<boolean> {
  const supabase = await createAuthenticatedClient()
  const { data } = await supabase.from('tasks').select('id').eq('id', id).maybeSingle()
  return Boolean(data)
}

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { id } = await params
  if (!(await visibleTask(id))) return NextResponse.json({ success: false, error: msg('No such task.') }, { status: 404 })

  const db = adminDb()
  const started = await startRun(db, { tenantId: auth.tenant_id, taskId: id, trigger: 'run_now', startedBy: auth.user.id })
  if (!started.ok) return NextResponse.json({ success: false, code: started.code, error: started.error }, { status: started.status })
  after(() => executeRun(db, started, { onHandBack: (s, reason) => ringHandBack(db, s, reason).then(() => {}) }))
  return NextResponse.json({ success: true, data: { run_id: started.runId, agent_name: started.agent.name } }, { status: 202 })
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const hidden = costsDenied(auth.role)
  if (hidden) return hidden
  const { id } = await params
  if (!(await visibleTask(id))) return NextResponse.json({ success: false, error: msg('No such task.') }, { status: 404 })
  const { data, error } = await adminDb().from('agent_task_runs').select(RUN_COLS)
    .eq('tenant_id', auth.tenant_id).eq('task_id', id).order('started_at', { ascending: false }).limit(5)
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  return NextResponse.json({ success: true, data })
}
