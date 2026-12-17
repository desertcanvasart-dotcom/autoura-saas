// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { taskEnquiry } from '@/lib/agents/enquiry'

/** The task's enquiry: whether to answer or follow up, what they asked for, and how to write to them. */
export const GET = v1<{ id: string }>('messages:read', (tx, ctx, _req, { id }) => taskEnquiry(tx, ctx, id))
