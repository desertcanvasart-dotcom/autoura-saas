// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { taskTripCheck } from '@/lib/agents/trip-check'

/** The task's trip: what is still open, the service lines behind it, and where to write to the traveller. */
export const GET = v1<{ id: string }>('bookings:read', (tx, ctx, _req, { id }) => taskTripCheck(tx, ctx, id))
