// GET /api/pricing-grid/rates?tier=standard&date=YYYY-MM-DD
// All available rate options, structured by grid slot for the dropdowns
// (lib/pricing/grid-rates — the same lists a grid save prices from).

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { roleDenied } from '@/lib/api-role-gate'
import { requireAuth } from '@/lib/supabase-server'
import { loadGridRates } from '@/lib/pricing/grid-rates'
import { loadNightProperties } from '@/lib/pricing/night-text'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (authResult.error || !authResult.supabase) {
      return NextResponse.json(
        { success: false, error: authResult.error || msg('Auth failed') },
        { status: authResult.status || 401 }
      )
    }
    const denied = roleDenied(authResult.role, 'staff')
    if (denied) return denied
    const { searchParams } = new URL(request.url)
    const rates = await loadGridRates(authResult.supabase, authResult.tenant_id!, {
      tier: searchParams.get('tier'),
      startDate: searchParams.get('date'),
    })
    // Every hotel and ship by name, whatever its tier: the grid checks each
    // day's text against the night it prices (lib/pricing/night-text). The
    // check is a help, so a failure to read the names never fails the rates.
    const nightProperties = await loadNightProperties(
      authResult.supabase as unknown as Parameters<typeof loadNightProperties>[0], authResult.tenant_id!,
    ).catch(err => {
      console.error('[pricing-grid/rates] hotel and ship names:', err)
      return []
    })
    return NextResponse.json({ success: true, data: rates, nightProperties })
  } catch (error: any) {
    console.error('Failed to fetch grid rates:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
