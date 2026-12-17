// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1Write } from '@/lib/agents/http'
import { quoteEnquiry } from '@/lib/agents/enquiry-quote'

/** A draft client quote for the task's customer, from a saved day tour. */
export const POST = v1Write<{ id: string }>('quotes:create', (tx, ctx, body, { id }) => quoteEnquiry(tx, ctx, id, body))
