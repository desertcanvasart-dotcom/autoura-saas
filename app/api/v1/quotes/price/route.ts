// /api/v1 — docs/integrations/PLAN.md Part B. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1, fail } from '@/lib/agents/http'
import { priceQuote } from '@/lib/agents/quotes'

/**
 * What a tour would cost the customer, priced by the company's own engine.
 * Saves nothing, so it needs no Idempotency-Key; it needs the same permission
 * as saving the quote.
 */
export const POST = v1('quotes:create', async (tx, ctx, req) => {
  const raw = await req.text()
  if (raw.length > 64 * 1024) return fail(413, 'too_large', 'The request body is over 64 KB.')
  let body: unknown
  try { body = JSON.parse(raw || '{}') } catch { return fail(400, 'bad_json', 'The body must be a JSON object.') }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return fail(400, 'bad_json', 'The body must be a JSON object.')
  return priceQuote(tx, ctx, body as Record<string, unknown>)
})
