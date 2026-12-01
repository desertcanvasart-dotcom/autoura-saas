// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1Write } from '@/lib/agents/http'
import { setStage } from '@/lib/agents/writes'

/** Move a client between lead, active and inactive. */
export const POST = v1Write<{ id: string }>('leads:write', (tx, ctx, body, { id }) => setStage(tx, ctx, id, body))
