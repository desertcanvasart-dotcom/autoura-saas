import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { PROOFS_BUCKET } from '@/lib/supplier-payments-server'

// GET /api/supplier-payments/[id]/proof — the transfer receipt, through a
// one-minute signed link. Never another company's file.

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const { id } = await params
  const db = adminDb()
  const { data: p } = await db.from('supplier_payments').select('proof_path').eq('id', id).eq('tenant_id', auth.tenant_id).maybeSingle()
  const path = (p as { proof_path?: string | null } | null)?.proof_path
  if (!path || !path.startsWith(`${auth.tenant_id}/`)) return NextResponse.json({ success: false, error: msg('No proof') }, { status: 404 })
  const { data, error } = await db.storage.from(PROOFS_BUCKET).createSignedUrl(path, 60)
  if (error || !data?.signedUrl) return NextResponse.json({ success: false, error: msg('The proof could not be opened.') }, { status: 500 })
  return NextResponse.redirect(data.signedUrl)
}
