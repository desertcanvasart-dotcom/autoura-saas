import { NextResponse } from 'next/server'
import { resolveMarginPercent } from '@/lib/pricing/resolve-margin'
import { cleanMarkupByType } from '@/lib/pricing/markup'
import { tenantTimeZone } from '@/lib/tenant-today'
import { todayInTimeZone } from '@/lib/today'
import { normalizeCode } from '@/lib/promotions/sale'
import { loadCoupon, websiteCoupon } from '@/lib/promotions/website-feed'
import { checkSharedRateLimit } from '@/lib/rate-limit-shared'
import { feedSite } from '../_auth'

// The data feed: does a coupon code a customer typed on the company's website
// work for this tour (?tours=CODE,CODE, its codes) and departure (?date=)?
// Answers that one code only; never lists codes. The site's server asks, with
// its own per-visitor limit; this one stops guessing through one key.
// lib/promotions/website-feed.ts (websiteCoupon).
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const found = await feedSite(request)
  if ('error' in found) return found.error
  const { db, site } = found
  const limit = await checkSharedRateLimit(`publish-coupon:${site.id}`, 'couponCheck')
  if (!limit.success) return NextResponse.json({ error: 'Too many codes tried — wait a little' }, { status: 429 })
  const url = new URL(request.url)
  const code = normalizeCode(url.searchParams.get('code'))
  const tourCodes = (url.searchParams.get('tours') ?? '').split(',').map(c => c.trim()).filter(Boolean).slice(0, 20)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('date') ?? '') ? url.searchParams.get('date') : null
  if (!code) return NextResponse.json({ valid: false, reason: 'unknown' })
  try {
    const [timeZone, company, coupon] = await Promise.all([
      tenantTimeZone(db as never, site.tenantId),
      db.from('tenants').select('default_margin_percent, markup_by_type').eq('id', site.tenantId).maybeSingle(),
      loadCoupon(db as never, site.tenantId, code),
    ])
    if (company.error) throw new Error(company.error.message)
    const general = resolveMarginPercent({ tenantDefault: company.data?.default_margin_percent }).marginPercent
    const byType = cleanMarkupByType(company.data?.markup_by_type) as Record<string, number> | null
    return NextResponse.json(
      websiteCoupon(coupon, { today: todayInTimeZone(timeZone), markups: [general, ...Object.values(byType ?? {})], tourCodes, date }),
      { headers: { 'cache-control': 'no-store' } },
    )
  } catch (err) {
    console.error('[feed/coupon]', (err as Error).message)
    return NextResponse.json({ error: 'The code could not be checked' }, { status: 500 })
  }
}
