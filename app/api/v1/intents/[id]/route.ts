// /api/v1 — docs/integrations/APPROVAL-QUEUE.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { getIntent, PROPOSE_SCOPES } from '@/lib/agents/intents'

export const GET = v1<{ id: string }>(PROPOSE_SCOPES, (tx, ctx, _req, { id }) => getIntent(tx, ctx, id))
