// /api/v1 — docs/integrations/SEATS-AND-TASKS.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1, v1Write } from '@/lib/agents/http'
import { getResource } from '@/lib/agents/queries'
import { patchTask } from '@/lib/agents/tasks'

export const GET = v1<{ id: string }>('tasks:read', (tx, ctx, _req, { id }) => getResource(tx, ctx, ['tasks'], id))

/** Status on (todo → in_progress → done), a note, checklist ticks, deliverables. Nothing else. */
export const PATCH = v1Write<{ id: string }>('tasks:write', (tx, ctx, body, { id }) => patchTask(tx, ctx, id, body))
