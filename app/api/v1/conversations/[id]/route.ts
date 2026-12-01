// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { getResource } from '@/lib/agents/queries'

export const GET = v1<{ id: string }>('messages:read', (tx, ctx, _req, { id }) => getResource(tx, ctx, ['conversations'], id))
