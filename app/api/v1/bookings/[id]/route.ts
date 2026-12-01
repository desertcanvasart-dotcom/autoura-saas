// /api/v1 — docs/integrations/PLAN.md Part B. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { getResource } from '@/lib/agents/queries'
import { V1_RESOURCES } from '@/lib/agents/resources'

export const GET = v1<{ id: string }>(V1_RESOURCES.bookings.scope, (tx, ctx, _req, { id }) => getResource(tx, ctx, ['bookings'], id))
