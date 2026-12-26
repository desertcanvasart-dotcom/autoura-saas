// ============================================
// API: CAPACITY FEED (Autoura -> Sawa)
// ============================================
// GET /api/integrations/capacity?days=120   (brand= optional, see Auth)
//
// The westbound half of the departure-mirror integration: Sawa fetches
// the mapped tenant's operator blackout/limited dates and uses them to
// fence which dates travelers can start (operating days say "Mondays";
// this feed says "but not THAT Monday").
//
// Auth: exact-match secret in the `x-sync-secret` header, compared in
// constant time (lib/sawa-sync-auth.ts, verifySawaSyncHeader). Server-to-
// server over TLS. THE COMPANY COMES FROM THE SECRET: the brand's own secret
// (website_webhook_secrets) returns that brand's dates, and a `brand=` that
// names another brand is a 403. The old SAWA_SYNC_SECRET / _PREVIOUS is
// still accepted while it is set on the server (the changeover), with the
// brand from `brand=` as before. Fails closed when no secret matches.
// ============================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifySawaSyncHeader, companyForSync } from '@/lib/sawa-sync-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const verified = await verifySawaSyncHeader(supabase, request.headers.get('x-sync-secret'))
  if (!verified) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(request.url)
  const days = Math.min(180, Math.max(1, Number(url.searchParams.get('days')) || 120))

  // The company is the one whose secret was presented; only the old sync
  // secret still takes it from `brand=`.
  const company = await companyForSync(supabase, verified, url.searchParams.get('brand'))
  if (!company.ok) {
    console.warn('[capacity-feed] refused', { code: company.code, secret_used: verified.secretUsed })
    const error = company.code === 'brand_required' ? 'brand query parameter is required.' : company.message
    return NextResponse.json({ success: false, error, code: company.code }, { status: company.status })
  }
  const brandKey = company.brandKey
  console.log('[capacity-feed] read', { brand: brandKey, secret_used: verified.secretUsed, days })

  const today = new Date().toISOString().slice(0, 10)
  const until = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
  const { data, error } = await supabase
    .from('operator_capacity')
    .select('date, status')
    .eq('tenant_id', company.tenantId)
    .gte('date', today)
    .lte('date', until)
    .in('status', ['blackout', 'limited', 'busy'])
  if (error) {
    return NextResponse.json({ success: false, error: 'Failed to read capacity.' }, { status: 500 })
  }

  const iso = (d: unknown) => String(d).slice(0, 10)
  return NextResponse.json({
    success: true,
    brand: brandKey,
    horizon_days: days,
    // blackout = date must not be offered; busy/limited = advisory
    blackouts: (data || []).filter((r) => r.status === 'blackout').map((r) => iso(r.date)),
    busy: (data || []).filter((r) => r.status !== 'blackout').map((r) => iso(r.date)),
  })
}
