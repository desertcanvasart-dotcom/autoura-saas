// /api/v1 — docs/integrations/PLAN.md Part B. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1, v1Write } from '@/lib/agents/http'
import { updateClient } from '@/lib/agents/writes'
import { getResource } from '@/lib/agents/queries'
import { V1_RESOURCES } from '@/lib/agents/resources'

export const GET = v1<{ id: string }>(V1_RESOURCES.clients.scope, (tx, ctx, _req, { id }) => getResource(tx, ctx, ['clients'], id))

/** Change a client's contact details and preferences. */
export const PATCH = v1Write<{ id: string }>('clients:write', (tx, ctx, body, { id }) => updateClient(tx, ctx, id, body))
