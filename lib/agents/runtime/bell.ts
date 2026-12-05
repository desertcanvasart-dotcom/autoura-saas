// ============================================
// Hand-back bell (docs/integrations/RUNNING-AGENTS.md, stage B, decision 6)
// ============================================
// When an agent hands a task back, the seat's backup person hears about it;
// with no backup (or no seat), the company's owners and admins do. Once per
// run (the dedupe key).

import { createNotification, notifyTeam, bellSnippet } from '@/lib/notifications'
import type { StartedRun } from './run'

type Db = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (table: string) => any
}

export const HANDBACK_ROLES = ['owner', 'admin']

export interface BellDeps {
  notifyMember: (input: { team_member_id: string; title: string; message: string; link: string; related_task_id: string }) => Promise<unknown>
  notifyTeam: typeof notifyTeam
}

const realDeps: BellDeps = {
  notifyMember: i => createNotification({ ...i, type: 'agent_handback' }),
  notifyTeam,
}

export function handBackText(agentName: string, taskTitle: string, reason: string): { title: string; message: string } {
  return {
    title: `${agentName} handed back: ${bellSnippet(taskTitle, 80)}`,
    message: bellSnippet(reason, 240),
  }
}

export async function ringHandBack(db: Db, started: StartedRun, reason: string, deps: BellDeps = realDeps): Promise<'backup' | 'team'> {
  const tenantId = started.tenantId
  const { data: task } = await db.from('tasks').select('title, seat_id').eq('id', started.taskId).eq('tenant_id', tenantId).maybeSingle()
  let backup: string | null = null
  if (task?.seat_id) {
    const { data: seat } = await db.from('seats').select('backup_member_id').eq('id', task.seat_id).eq('tenant_id', tenantId).maybeSingle()
    backup = seat?.backup_member_id ?? null
  }
  const text = handBackText(started.agent.name, task?.title ?? 'a task', reason)
  const link = '/tasks'
  if (backup) {
    await deps.notifyMember({ team_member_id: backup, link, related_task_id: started.taskId, ...text })
    return 'backup'
  }
  await deps.notifyTeam({ tenant_id: tenantId, dedupe_key: `agent-handback:${started.runId}`, type: 'agent_handback', link, roles: HANDBACK_ROLES, ...text })
  return 'team'
}
