// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1, v1Write } from '@/lib/agents/http'
import { rateRequestDetail, summariseRateRequest } from '@/lib/agents/rate-requests'

/** One rate request and the supplier's answers in full. */
export const GET = v1<{ id: string }>('suppliers:propose', (tx, ctx, _req, { id }) => rateRequestDetail(tx, ctx, id))

/** Record the agent's reading of the answers. Nothing else can be changed. */
export const PATCH = v1Write<{ id: string }>('suppliers:propose', (tx, ctx, body, { id }) => summariseRateRequest(tx, ctx, id, body))
