// /api/v1 — docs/integrations/PLAN.md Part B. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { getResource } from '@/lib/agents/queries'

/** The id from a quote.* event, whichever book it is in. */
export const GET = v1<{ id: string }>('quotes:read', (tx, ctx, _req, { id }) => getResource(tx, ctx, ['quotes-b2c', 'quotes-b2b'], id))
