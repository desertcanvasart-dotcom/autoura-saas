// ============================================
// "Let me see it first": the email a button would send, then Send or Back
// ============================================
// The route builds the email (PUT, lib/email/email-preview); the window loads
// only when it is opened (components/inbox/AppEmailPreview).

import { msg } from '@/lib/i18n/core'
import type { PreviewedEmail } from './email-preview'

// One at a time: a second click while the first is loading or open must not
// end in the same email sent twice.
let open = false

/**
 * Shows the email(s) POSTing `body` to `url` would send. True: the person
 * pressed Send, so send it now. False: they went back. Throws with the
 * route's own words when there is nothing it could send.
 */
export async function previewBeforeSend(
  url: string, body: Record<string, unknown> = {}, sendLabel?: (count: number) => string,
): Promise<boolean> {
  if (open) return false
  open = true
  try {
    return await show(url, body, sendLabel)
  } finally {
    open = false
  }
}

async function show(url: string, body: Record<string, unknown>, sendLabel?: (count: number) => string): Promise<boolean> {
  const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({})) as { success?: boolean; error?: string; code?: string; expired?: unknown[]; preview?: PreviewedEmail[] }
  // `code`: the route's reason, for a screen that can offer a way on.
  if (!res.ok || !data.success || !data.preview) throw Object.assign(new Error(data.error || msg('The email could not be prepared')), { code: data.code, expired: data.expired })
  if (!data.preview.length) throw new Error(msg('There is nothing to send'))
  return showEmails(data.preview, sendLabel?.(data.preview.length))
}

/** Shows emails already written; true when the person presses Send. */
export async function showEmails(emails: PreviewedEmail[], sendLabel?: string): Promise<boolean> {
  const { openAppEmails } = await import('@/components/inbox/AppEmailPreview')
  return openAppEmails(emails, sendLabel)
}
