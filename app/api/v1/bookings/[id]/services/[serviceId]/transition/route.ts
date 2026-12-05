// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1Write } from '@/lib/agents/http'
import { transitionService } from '@/lib/agents/writes'

/** Move a service line on {to, note?}, through the app's own transition rules. */
export const POST = v1Write<{ id: string; serviceId: string }>('operations:write', (tx, ctx, body, { id, serviceId }) => transitionService(tx, ctx, id, serviceId, body))
