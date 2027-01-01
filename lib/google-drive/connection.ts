// ============================================
// A company's Google Drive connection (migration 531)
// ============================================
// Separate from Gmail: its own consent, asking for drive.file (the files
// Autoura makes, nothing else in the Drive) and the account's address. It
// comes back through the same /api/auth/google/callback address, told apart
// by its signed state, so Google Cloud needs no new redirect address.
//
// Server only. The token never leaves this file's callers.

import { msg } from '@/lib/i18n/core'
import { createOAuthClient, getTokensFromCode, getUserEmail } from '@/lib/gmail'
import { google } from '@/lib/google'
import { isInvalidGrant } from '@/lib/gmail-revoke'
import { missingGoogleScopes } from '@/lib/google-scopes'
import { signState } from '@/lib/oauth-state'
import { adminDb } from '@/lib/supabase-server'
import { openToken, sealToken } from '@/lib/token-crypto'
import type { DriveFiles } from './files'

const TABLE = 'google_drive_connections'

export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.email',
]

const STATE_PREFIX = 'drive:'

export function driveAuthUrl(userId: string, tenantId: string): string {
  return createOAuthClient().generateAuthUrl({
    access_type: 'offline',
    scope: DRIVE_SCOPES,
    // Always ask which account: the company's Drive is often not the person's own.
    prompt: 'consent select_account',
    state: signState(`${STATE_PREFIX}${userId}:${tenantId}`),
  })
}

/** The person and company of a Drive state; null for a Gmail one. Give it a VERIFIED payload. */
export function readDriveState(payload: string | null): { userId: string; tenantId: string } | null {
  if (!payload?.startsWith(STATE_PREFIX)) return null
  const [userId, tenantId] = payload.slice(STATE_PREFIX.length).split(':')
  return userId && tenantId ? { userId, tenantId } : null
}

export interface DriveConnection {
  email: string
  refresh_token: string
  root_folder_id: string | null
  needs_reconnect: boolean
  connected_at: string
}

export async function readConnection(tenantId: string): Promise<DriveConnection | null> {
  const { data, error } = await adminDb().from(TABLE)
    .select('email, refresh_token, root_folder_id, needs_reconnect, connected_at')
    .eq('tenant_id', tenantId).maybeSingle()
  if (error) throw new Error(`Google Drive connection could not be read: ${error.message}`)
  return (data as DriveConnection | null) ?? null
}

/** Swap Google's code for a token and keep it. Returns the error code to show, or null. */
export async function finishConnect(code: string, userId: string, tenantId: string): Promise<string | null> {
  const tokens = await getTokensFromCode(code)
  if (!tokens.access_token || !tokens.refresh_token) return 'no_tokens'
  if (missingGoogleScopes(tokens.scope, DRIVE_SCOPES).length > 0) return 'missing_scopes'
  const email = await getUserEmail(tokens.access_token)
  if (!email) return 'no_tokens'

  const before = await readConnection(tenantId)
  const now = new Date().toISOString()
  const { error } = await adminDb().from(TABLE).upsert({
    tenant_id: tenantId,
    email,
    refresh_token: sealToken(tokens.refresh_token),
    // Another account cannot see the old account's folder: it starts its own.
    root_folder_id: before?.email === email ? before.root_folder_id : null,
    needs_reconnect: false,
    connected_by: userId,
    connected_at: now,
    updated_at: now,
  }, { onConflict: 'tenant_id' })
  if (error) throw new Error(`Google Drive connection could not be saved: ${error.message}`)
  return null
}

export function driveFiles(connection: DriveConnection): DriveFiles {
  const client = createOAuthClient()
  client.setCredentials({ refresh_token: openToken(connection.refresh_token) })
  return google.drive({ version: 'v3', auth: client }).files as unknown as DriveFiles
}

export async function updateConnection(tenantId: string, patch: { root_folder_id?: string; needs_reconnect?: boolean }): Promise<void> {
  const { error } = await adminDb().from(TABLE).update({ ...patch, updated_at: new Date().toISOString() }).eq('tenant_id', tenantId)
  if (error) console.error('google-drive: connection not updated', error.message)
}

/**
 * Forget the company's Drive. The files stay in it.
 *
 * Google revokes a person's whole permission for Autoura at once, not one
 * token: revoking here would also cut the Gmail inbox, or another company's
 * Drive, of the same Google account. So the revoke happens only when nothing
 * else here uses that account; otherwise only the stored token goes.
 */
export async function disconnectDrive(tenantId: string): Promise<{ revoked: boolean }> {
  const connection = await readConnection(tenantId)
  if (!connection) return { revoked: false }
  const db = adminDb()
  const [mail, drives] = await Promise.all([
    db.from('gmail_tokens').select('user_id').ilike('email', connection.email.replace(/[\\%_]/g, '\\$&')).limit(1),
    db.from(TABLE).select('tenant_id').eq('email', connection.email).neq('tenant_id', tenantId).limit(1),
  ])
  // When it cannot be checked, do not risk cutting someone's inbox.
  const shared = !!mail.error || !!drives.error || (mail.data ?? []).length > 0 || (drives.data ?? []).length > 0

  const { error } = await db.from(TABLE).delete().eq('tenant_id', tenantId)
  if (error) throw new Error(`Google Drive connection could not be removed: ${error.message}`)
  if (shared) return { revoked: false }
  try {
    const token = openToken(connection.refresh_token)
    await Promise.race([
      createOAuthClient().revokeToken(token),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 10_000)),
    ])
    return { revoked: true }
  } catch (err) {
    console.warn('google-drive: Google did not confirm the revoke', err instanceof Error ? err.message : err)
    return { revoked: false }
  }
}

export interface DriveProblem { status: number; error: string; reconnect: boolean }

/** What went wrong at Google, in words for the operator. */
export function driveProblem(err: unknown): DriveProblem {
  if (isInvalidGrant(err)) {
    return { status: 409, reconnect: true, error: msg('Google Drive needs to be connected again. An admin can do it in Settings → Google Drive.') }
  }
  const e = err as { message?: string; response?: { data?: unknown } } | null
  const text = `${e?.message ?? ''} ${JSON.stringify(e?.response?.data ?? '')}`
  if (/storageQuotaExceeded/i.test(text)) return { status: 507, reconnect: false, error: msg('The Google Drive is full. Free some space in it, then save again.') }
  if (/accessNotConfigured|has not been used in project|SERVICE_DISABLED/i.test(text)) {
    return { status: 503, reconnect: false, error: msg('Google Drive is not switched on for Autoura yet: the Google Drive API has to be enabled in Google Cloud.') }
  }
  return { status: 502, reconnect: false, error: msg('Google Drive did not accept the sheet. Please try again.') }
}
