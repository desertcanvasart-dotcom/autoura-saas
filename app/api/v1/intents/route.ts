// /api/v1 — docs/integrations/APPROVAL-QUEUE.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1, v1Write } from '@/lib/agents/http'
import { listIntents, proposeIntent, PROPOSE_SCOPES } from '@/lib/agents/intents'

/** This agent's own proposals. Row security already limits an agent to its own. */
export const GET = v1(PROPOSE_SCOPES, (tx, ctx, req) => listIntents(tx, ctx, new URL(req.url)))

/** Propose an action for a person to approve in Approvals. The kind's own permission is checked inside. */
export const POST = v1Write(PROPOSE_SCOPES, (tx, ctx, body) => proposeIntent(tx, ctx, body))
