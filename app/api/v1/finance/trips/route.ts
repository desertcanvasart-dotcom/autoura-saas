// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { tripPnl } from '@/lib/agents/finance'

/** Per-trip profit and loss, as the app's own report computes it. */
export const GET = v1('finance:read', (tx, ctx, req) => tripPnl(tx, ctx, new URL(req.url)))
