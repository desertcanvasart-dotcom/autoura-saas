import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { pageReader, VIEWER_COMPANY_FIELDS } from '@/lib/viewer-reads'

// ============================================
// /api/me/company — the current company, as a viewer may see it
// ============================================
// The company row also holds its margins, so a viewer's login cannot read it
// (migration 569). This is what their pages need: name, look, currency, dates.

export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { data, error } = await pageReader(auth)
    .from('tenants').select(VIEWER_COMPANY_FIELDS.join(', ')).eq('id', auth.tenant_id).maybeSingle()
  if (error || !data) {
    console.error('/api/me/company:', error?.message ?? 'no company')
    return NextResponse.json({ success: false, error: 'Could not load the company' }, { status: 500 })
  }
  return NextResponse.json({ success: true, data })
}
