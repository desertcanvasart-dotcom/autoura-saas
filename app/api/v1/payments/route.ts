// /api/v1 — docs/integrations/PLAN.md Part B. Bearer agent token; runs as the agent (lib/agents/db.ts).
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

import { v1, fail } from '@/lib/agents/http'
import { listResource } from '@/lib/agents/queries'

const KINDS = { booking: 'payments-booking', itinerary: 'payments-itinerary', invoice: 'payments-invoice' } as const

/** ?kind=booking (default), itinerary or invoice — the payment_kind of a payment.recorded event. */
export const GET = v1('payments:read', (tx, ctx, req) => {
  const url = new URL(req.url)
  const kind = (url.searchParams.get('kind') ?? 'booking') as keyof typeof KINDS
  if (!(kind in KINDS)) return Promise.resolve(fail(400, 'bad_kind', 'kind is booking, itinerary or invoice.'))
  return listResource(tx, ctx, KINDS[kind], url)
})
