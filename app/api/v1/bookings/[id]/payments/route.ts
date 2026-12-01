// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1Write } from '@/lib/agents/http'
import { recordPayment } from '@/lib/agents/writes'

/** Record a payment against the booking, in its currency. */
export const POST = v1Write<{ id: string }>('payments:write', (tx, ctx, body, { id }) => recordPayment(tx, ctx, id, body))
