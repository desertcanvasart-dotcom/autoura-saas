// /api/v1 — docs/integrations/PLAN.md Part B. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'

/** Who this token is: the agent, its company and its permissions. Any live token may ask. */
export const GET = v1(null, async (_tx, ctx) => ({ status: 200, body: { data: { agent_id: ctx.agentId, company_id: ctx.tenantId, scopes: ctx.scopes } } }))
