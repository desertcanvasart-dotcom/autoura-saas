import { NextResponse } from 'next/server'
import { resolveMarginPercent } from '@/lib/pricing/resolve-margin'
import { cleanMarkupByType } from '@/lib/pricing/markup'
import { tenantTimeZone } from '@/lib/tenant-today'
import { todayInTimeZone } from '@/lib/today'
import { loadWebsiteSales } from '@/lib/promotions/website-feed'
import { feedSite } from '../_auth'

// The data feed: the sales on today (Settings → Sales and discounts), for the
// company's own website to show on its public prices. Already checked here:
// never below cost, and no tour that was in another sale in the 30 days before.
// lib/promotions/website-feed.ts.
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const found = await feedSite(request)
  if ('error' in found) return found.error
  const { db, site } = found
  try {
    const [timeZone, company] = await Promise.all([
      tenantTimeZone(db as never, site.tenantId),
      db.from('tenants').select('default_margin_percent, markup_by_type').eq('id', site.tenantId).maybeSingle(),
    ])
    if (company.error) throw new Error(company.error.message)
    const general = resolveMarginPercent({ tenantDefault: company.data?.default_margin_percent }).marginPercent
    const sales = await loadWebsiteSales(db as never, site.tenantId, todayInTimeZone(timeZone), timeZone, general,
      cleanMarkupByType(company.data?.markup_by_type) as Record<string, number> | null)
    return NextResponse.json(sales, { headers: { 'cache-control': 'private, max-age=60' } })
  } catch (err) {
    console.error('[feed/sales]', (err as Error).message)
    return NextResponse.json({ error: 'The sales could not be read' }, { status: 500 })
  }
}
