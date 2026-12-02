// /api/v1 — docs/integrations/PLAN.md Part B. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1, v1Write, fail } from '@/lib/agents/http'
import { createQuote } from '@/lib/agents/quotes'
import { listResource } from '@/lib/agents/queries'

/** ?type=b2c (default) or b2b — the two quote books have different fields. */
export const GET = v1('quotes:read', (tx, ctx, req) => {
  const url = new URL(req.url)
  const type = url.searchParams.get('type') ?? 'b2c'
  if (type !== 'b2c' && type !== 'b2b') return Promise.resolve(fail(400, 'bad_type', 'type is b2c or b2b.'))
  return listResource(tx, ctx, type === 'b2b' ? 'quotes-b2b' : 'quotes-b2c', url)
})

/** A draft B2B quote, priced by the company's own engine (lib/agents/quotes.ts). */
export const POST = v1Write('quotes:create', (tx, ctx, body) => createQuote(tx, ctx, body))
