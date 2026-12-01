// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1Write } from '@/lib/agents/http'
import { draftReply } from '@/lib/agents/writes'

/** A reply into the Copilot queue, "Drafted by <agent>". A person approves and sends it. */
export const POST = v1Write<{ id: string }>('messages:draft', (tx, ctx, body, { id }) => draftReply(tx, ctx, id, body))
