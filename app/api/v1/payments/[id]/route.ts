// /api/v1 — docs/integrations/PLAN.md Part B. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { getResource } from '@/lib/agents/queries'

/** The id from a payment.recorded event, whichever ledger it is in. */
export const GET = v1<{ id: string }>('payments:read', (tx, ctx, _req, { id }) => getResource(tx, ctx, ['payments-booking', 'payments-itinerary', 'payments-invoice'], id))
