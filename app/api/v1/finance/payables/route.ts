// /api/v1 — docs/integrations/AGENT-API.md. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1 } from '@/lib/agents/http'
import { payables } from '@/lib/agents/finance'

/** Unpaid supplier costs with due dates and ageing (the Accounts Payable rules). */
export const GET = v1('finance:read', (tx, ctx, req) => payables(tx, ctx, new URL(req.url)))
