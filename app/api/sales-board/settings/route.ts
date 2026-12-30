import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { salesContext, fail } from '@/lib/sales/server'
import { parseWorkingHours } from '@/lib/sales/working-hours'

// PUT /api/sales-board/settings { days, start, end }: the working hours a
// waiting customer's delay is counted in. Admins only.
export async function PUT(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const denied = roleDenied(ctx.auth.role, 'admin')
  if (denied) return denied
  const hours = parseWorkingHours(await request.json().catch(() => null))
  if (!hours) return fail(msg('Choose at least one day, and a start time before the end time.'))
  const { error } = await adminDb().from('tenants').update({ working_hours: hours }).eq('id', ctx.auth.tenant_id)
  if (error) {
    console.error('Working hours failed:', error.message)
    return fail(msg('Could not save the working hours'), 500)
  }
  return NextResponse.json({ success: true, data: hours })
}
