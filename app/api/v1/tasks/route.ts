// /api/v1 — docs/integrations/SEATS-AND-TASKS.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { listResource } from '@/lib/agents/queries'

/** This agent's own tasks: assigned to it, or nobody's tasks of a seat it holds (row security, migration 490). */
export const GET = v1('tasks:read', (tx, ctx, req) => listResource(tx, ctx, 'tasks', new URL(req.url)))
