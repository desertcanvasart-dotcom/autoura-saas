// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { listResource } from '@/lib/agents/queries'

export const GET = v1('messages:read', (tx, ctx, req) => listResource(tx, ctx, 'conversations', new URL(req.url)))
