// ============================================
// What a manual "Sync" tells the person who clicked it
// ============================================
// The inbox's refresh icon ignored the sync's answer entirely, and the
// Conversations page reported a partial run (mail that could not be
// downloaded or saved) as plain success. A sync that refused — no Gmail
// connected for this login, the Google sign-in expired — looked exactly like
// "no new mail" (2026-10-02).

import { ENGLISH, type Words } from '@/lib/i18n/core'

export interface SyncResponse {
  success?: boolean
  error?: string
  warning?: string
  messages_created?: number
  conversations_created?: number
  conversations_updated?: number
  conversations_reopened?: number
}

/** Why a refused sync was refused, in words the person can act on. */
function explainError(error: string, t: Words['t']): string {
  if (/gmail not connected/i.test(error)) {
    return t('No Gmail account is connected to your login, so there is nothing to sync. Connect Gmail in Settings → Email, or sync from the account that connected it.')
  }
  if (/invalid_grant|token has been expired or revoked|unauthorized_client/i.test(error)) {
    return t('Google no longer accepts this Gmail connection. Reconnect Gmail in Settings → Email.')
  }
  return t('Sync failed: {reason}', { reason: error })
}

export function syncSummary(ok: boolean, data: SyncResponse, { t, tn }: Words = ENGLISH): { kind: 'success' | 'warning' | 'error' | 'info'; text: string } {
  if (!ok || data.success === false) return { kind: 'error', text: explainError(data.error || t('unknown error'), t) }

  const created = data.messages_created ?? 0
  const reopened = data.conversations_reopened ?? 0
  const parts = [tn(created, { one: '{count} new message', other: '{count} new messages' })]
  if (data.conversations_created) parts.push(tn(data.conversations_created, { one: '{count} new conversation', other: '{count} new conversations' }))
  if (reopened) parts.push(tn(reopened, { one: '{count} moved back from Archived', other: '{count} moved back from Archived' }))
  const text = parts.join(', ')

  if (data.warning) return { kind: 'warning', text: `${text}. ${data.warning}` }
  return created === 0 && !reopened
    ? { kind: 'info', text: t('Up to date: no new mail since the last sync.') }
    : { kind: 'success', text: t('Synced: {what}.', { what: text }) }
}
