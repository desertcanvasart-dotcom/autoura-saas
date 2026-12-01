// /api/v1 — docs/integrations/PLAN.md Part B. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { listEvents } from '@/lib/agents/queries'

export const GET = v1('events:read', (tx, ctx, req) => listEvents(tx, ctx, new URL(req.url)))
