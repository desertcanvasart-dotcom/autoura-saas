// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1Write } from '@/lib/agents/http'
import { setQuoteStatus } from '@/lib/agents/writes'

/** Mark a quote expired or rejected. */
export const POST = v1Write<{ id: string }>('quotes:write', (tx, ctx, body, { id }) => setQuoteStatus(tx, ctx, id, body))
