// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { taskRateRequests } from '@/lib/agents/rate-requests'

/** The task's hotel and cruise stays, whom the agent may propose to ask, and the requests made so far. */
export const GET = v1<{ id: string }>('suppliers:propose', (tx, ctx, _req, { id }) => taskRateRequests(tx, ctx, id))
