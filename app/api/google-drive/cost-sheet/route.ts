// POST /api/google-drive/cost-sheet — save a trip's cost sheet as a Google
// Sheet in the company's Drive (docs/plans/GOOGLE-DRIVE.md).
//
// The browser makes the workbook, the same file as "Download costs (Excel)",
// and sends it as a form with the trip's name, client and start date. The
// company is the caller's own; viewers see no costs, so they are refused.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { driveFiles, driveProblem, readConnection, updateConnection } from '@/lib/google-drive/connection'
import { isUuid, saveSheet } from '@/lib/google-drive/files'

export const dynamic = 'force-dynamic'

const MAX_BYTES = 5 * 1024 * 1024

export async function POST(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied

  const bad = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status })
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES + 64 * 1024) return bad(msg('The sheet is too large.'), 413)
  const form = await request.formData().catch(() => null)
  const file = form?.get('file')
  if (!form || !(file instanceof Blob) || file.size === 0) return bad(msg('No sheet was sent.'))
  if (file.size > MAX_BYTES) return bad(msg('The sheet is too large.'), 413)
  const workbook = Buffer.from(await file.arrayBuffer())
  // An .xlsx is a zip: "PK".
  if (workbook[0] !== 0x50 || workbook[1] !== 0x4b) return bad(msg('That is not an Excel file.'))
  const text = (key: string) => { const v = form.get(key); return typeof v === 'string' ? v : '' }

  try {
    const connection = await readConnection(auth.tenant_id)
    if (!connection) return bad(msg('Google Drive is not connected. An admin can connect it in Settings → Google Drive.'), 409)
    const { data: tenant } = await auth.supabase.from('tenants').select('company_name').eq('id', auth.tenant_id).maybeSingle()

    const itineraryId = text('itineraryId')
    const saved = await saveSheet(driveFiles(connection), {
      tenantId: auth.tenant_id,
      companyName: tenant?.company_name ?? '',
      clientName: text('clientName'),
      tripName: text('tripName'),
      startDate: text('startDate') || null,
      itineraryId: isUuid(itineraryId) ? itineraryId : null,
    }, workbook, connection.root_folder_id)

    if (saved.rootFolderId !== connection.root_folder_id || connection.needs_reconnect) {
      await updateConnection(auth.tenant_id, { root_folder_id: saved.rootFolderId, needs_reconnect: false })
    }
    return NextResponse.json({ success: true, data: { url: saved.url, name: saved.name } })
  } catch (err) {
    const problem = driveProblem(err)
    console.error('POST google-drive/cost-sheet:', err instanceof Error ? err.message : err)
    if (problem.reconnect) await updateConnection(auth.tenant_id, { needs_reconnect: true })
    return bad(problem.error, problem.status)
  }
}
