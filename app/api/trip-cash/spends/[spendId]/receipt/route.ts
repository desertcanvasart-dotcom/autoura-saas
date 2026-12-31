import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { costsDenied } from '@/lib/api-role-gate'
import { RECEIPTS_BUCKET } from '@/lib/trip-cash-server'

// GET /api/trip-cash/spends/[spendId]/receipt — open the receipt: a redirect
// to a one-minute signed link. Never to another company's file.

export async function GET(_req: NextRequest, { params }: { params: Promise<{ spendId: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const hidden = costsDenied(auth.role)
  if (hidden) return hidden
  const { spendId } = await params
  const db = adminDb()
  const { data: s } = await db.from('trip_cash_spends').select('receipt_path').eq('id', spendId).eq('tenant_id', auth.tenant_id).maybeSingle()
  const path = (s as { receipt_path?: string | null } | null)?.receipt_path
  if (!path || !path.startsWith(`${auth.tenant_id}/`)) return NextResponse.json({ success: false, error: msg('No receipt') }, { status: 404 })
  const { data, error } = await db.storage.from(RECEIPTS_BUCKET).createSignedUrl(path, 60)
  if (error || !data?.signedUrl) return NextResponse.json({ success: false, error: msg('The receipt could not be opened.') }, { status: 500 })
  return NextResponse.redirect(data.signedUrl)
}
