// /api/google-drive — the company's Google Drive connection (migration 531)
//
// GET    → connected or not, the account's address, and whether the caller may
//          change it. Never the token.
// POST   → the Google address to send an admin to, to connect.
// DELETE → forget the connection (admins). Files already saved stay in Drive.

import { msg } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleAllows, roleDenied } from '@/lib/api-role-gate'
import { checkGoogleRedirect } from '@/lib/oauth-config'
import { disconnectDrive, driveAuthUrl, readConnection } from '@/lib/google-drive/connection'

export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  try {
    const c = await readConnection(auth.tenant_id)
    const canManage = roleAllows(auth.role, 'admin')
    return NextResponse.json({
      success: true,
      data: {
        connected: !!c,
        needsReconnect: c?.needs_reconnect ?? false,
        canManage,
        email: canManage ? c?.email ?? null : null,
        connectedAt: c?.connected_at ?? null,
      },
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    console.error('GET google-drive:', err)
    return NextResponse.json({ success: false, error: msg('Could not check the Google Drive connection.') }, { status: 500 })
  }
}

export async function POST() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'admin')
  if (denied) return denied
  const check = checkGoogleRedirect(process.env.GOOGLE_REDIRECT_URI, process.env.NEXT_PUBLIC_APP_URL)
  if (!check.ok) {
    console.error('Google Drive connect blocked:', check.hint)
    return NextResponse.json({ success: false, error: msg('The Google connection is not set up correctly on this server.') }, { status: 503 })
  }
  return NextResponse.json({ success: true, data: { authUrl: driveAuthUrl(auth.user.id, auth.tenant_id) } })
}

export async function DELETE() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'admin')
  if (denied) return denied
  try {
    await disconnectDrive(auth.tenant_id)
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('DELETE google-drive:', err)
    return NextResponse.json({ success: false, error: msg('Could not disconnect Google Drive.') }, { status: 500 })
  }
}
