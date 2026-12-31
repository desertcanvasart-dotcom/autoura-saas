import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { isUuid } from '@/lib/agents/queries'
import { salesContext, fail } from '@/lib/sales/server'
import { loadEnquiryStart } from '@/lib/publish/load-enquiry-start'
import { requestQuoteStart } from '@/lib/request-card/quote-start'
import type { CardEntries } from '@/lib/request-card/fields'

// ============================================
// GET /api/conversations/request-card/quote-start?request=<sales case>
// ============================================
// What "Quote this request" opens the Pricing Grid with: the client, and the
// trip details a person confirmed (lib/request-card/quote-start). Read-only,
// as the signed-in member. A company whose chats are not read has no card:
// the client, and the website request when there is one.

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { supabase: db, tenant_id } = ctx.auth
  const id = request.nextUrl.searchParams.get('request')
  if (!isUuid(id)) return fail(msg('Choose the request.'))
  try {
    const [found, card] = await Promise.all([
      db.from('sales_cases').select('client_id, publish_enquiry_id').eq('id', id).eq('tenant_id', tenant_id).maybeSingle(),
      db.from('request_cards').select('details, suggested').eq('case_id', id).eq('tenant_id', tenant_id).maybeSingle(),
    ])
    const failed = found.error ?? card.error
    if (failed) throw new Error(failed.message)
    if (!found.data) return fail(msg('Request not found'), 404)
    const enquiry = found.data.publish_enquiry_id ? await loadEnquiryStart(db as never, tenant_id!, found.data.publish_enquiry_id) : null
    return NextResponse.json({ success: true, data: requestQuoteStart({
      clientId: found.data.client_id, enquiry,
      details: (card.data?.details ?? {}) as CardEntries, suggested: (card.data?.suggested ?? {}) as CardEntries,
    }) })
  } catch (e) {
    console.error('Starting a quote from a chat failed:', e instanceof Error ? e.message : e)
    return fail(msg('Could not read the request'), 500)
  }
}
