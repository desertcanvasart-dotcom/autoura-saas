// /api/v1 — docs/integrations/APPROVAL-QUEUE.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1Write } from '@/lib/agents/http'
import { cancelIntent, PROPOSE_SCOPES } from '@/lib/agents/intents'

/** Withdraw this agent's own proposal while it still waits. */
export const POST = v1Write<{ id: string }>(PROPOSE_SCOPES, (tx, ctx, body, { id }) => cancelIntent(tx, ctx, id, body))
