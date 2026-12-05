// /api/v1 — docs/integrations/PLAN.md Part B. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { listResource } from '@/lib/agents/queries'
import { V1_RESOURCES } from '@/lib/agents/resources'

export const GET = v1(V1_RESOURCES.bookings.scope, (tx, ctx, req) => listResource(tx, ctx, 'bookings', new URL(req.url)))
