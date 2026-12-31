// ============================================
// Sales board: the server side
// ============================================
// Staff only, and only where the board is switched on
// (tenants.sales_board_enabled). Reads go through the person's own client
// (row-level security); sales_cases is closed to browser writes (507), so
// changes use the service role and ALWAYS filter by the caller's company.

import { NextResponse } from 'next/server'
import { msg } from '@/lib/i18n/core'
import { requireAuth, type RequireAuthResult } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { resolveTimeZone } from '@/lib/tenant-today'
import { todayInTimeZone } from '@/lib/today'
import { DEFAULT_WORKING_HOURS, parseWorkingHours } from './working-hours'
import type { CardContext } from './board'

type SignedIn = Extract<RequireAuthResult, { error: null }>

export interface SalesContext {
  auth: SignedIn
  card: CardContext
  currency: string
}

export const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status })

export async function salesContext(): Promise<SalesContext | NextResponse> {
  const auth = await requireAuth()
  if (auth.error !== null) return fail(auth.error, auth.status)
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { data: tenant, error } = await auth.supabase
    .from('tenants')
    .select('sales_board_enabled, working_hours, timezone, default_currency')
    .eq('id', auth.tenant_id)
    .maybeSingle()
  if (error) {
    console.error('Sales board: company settings failed:', error.message)
    return fail(msg('Could not load the sales board'), 500)
  }
  if (!tenant?.sales_board_enabled) {
    return fail(msg('The sales board is not switched on for your company yet. Ask your Autoura administrator.'), 403)
  }
  const now = new Date()
  const timeZone = resolveTimeZone(tenant.timezone)
  return {
    auth,
    currency: tenant.default_currency || 'EUR',
    card: { now, timeZone, today: todayInTimeZone(timeZone, now), hours: parseWorkingHours(tenant.working_hours) ?? DEFAULT_WORKING_HOURS },
  }
}
