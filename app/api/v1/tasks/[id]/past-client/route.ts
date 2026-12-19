// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { taskPastClient } from '@/lib/agents/past-client'

/** The task's past client: why they are due, their trips, the company's tours and sales on now, and how to write. */
export const GET = v1<{ id: string }>('messages:read', (tx, ctx, _req, { id }) => taskPastClient(tx, ctx, id))
