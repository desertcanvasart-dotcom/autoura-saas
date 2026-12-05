// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { tripPnl } from '@/lib/agents/finance'

/** One trip's profit and loss (the itinerary id). */
export const GET = v1<{ id: string }>('finance:read', (tx, ctx, req, { id }) => {
  const url = new URL(req.url)
  url.searchParams.set('itinerary_id', id)
  return tripPnl(tx, ctx, url)
})
