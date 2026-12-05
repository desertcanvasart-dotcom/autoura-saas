// /api/v1 — docs/integrations/PLAN.md Part B. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1, v1Write } from '@/lib/agents/http'
import { createLead } from '@/lib/agents/writes'
import { listResource } from '@/lib/agents/queries'
import { V1_RESOURCES } from '@/lib/agents/resources'

export const GET = v1(V1_RESOURCES.leads.scope, (tx, ctx, req) => listResource(tx, ctx, 'leads', new URL(req.url)))

/** Create a lead. */
export const POST = v1Write('leads:write', (tx, ctx, body) => createLead(tx, ctx, body))
