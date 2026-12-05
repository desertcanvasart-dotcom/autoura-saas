// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { listResource, isUuid } from '@/lib/agents/queries'
import { fail } from '@/lib/agents/http'

/** The booking's service lines (hotels, guides, transport…) and their status. */
export const GET = v1<{ id: string }>('bookings:read', (tx, ctx, req, { id }) => {
  if (!isUuid(id)) return Promise.resolve(fail(400, 'bad_id', 'The booking id is a UUID.'))
  const url = new URL(req.url)
  url.searchParams.set('booking_id', id)
  return listResource(tx, ctx, 'booking-services', url)
})
