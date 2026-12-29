// ============================================
// Tell the super admins a WhatsApp message is waiting for a company
// ============================================
// A message held on the shared number (lib/whatsapp-shared-routing) sits in a
// list only a super admin can open, and until 567 nobody was told it was
// there: the customer waited for whoever happened to look.
//
// An email to every SUPER_ADMIN_EMAILS address, and the ops webhook when one
// is set — as lib/events/alerts and lib/publish/sync/alerts do. The number is
// masked and the message is not quoted: the page shows both, signed in.
//
// One alert per phone per hour, so a customer sending ten lines is one email.
// Best effort: the message is already kept, so nothing here may fail the
// webhook. A failed alert is not marked, so the next message tries again.

import { sendSystemEmail } from '@/lib/email'
import { maskPhone } from '@/lib/log-mask'
import { conversationPhoneKeys } from '@/lib/whatsapp-phone'
import { columnMissing } from '@/lib/whatsapp-tenant'
import type { HoldReason } from '@/lib/whatsapp-shared-routing'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- as lib/whatsapp-shared-routing
type Db = any

const QUIET_MS = 60 * 60 * 1000

export async function alertHeldMessage(
  db: Db, held: { messageSid: string; phoneNumber: string; reason: HoldReason },
): Promise<'sent' | 'quiet' | 'failed'> {
  try {
    const { data: recent, error } = await db
      .from('whatsapp_held_messages')
      .select('id')
      .in('from_number', conversationPhoneKeys(held.phoneNumber))
      .gte('alerted_at', new Date(Date.now() - QUIET_MS).toISOString())
      .limit(1)
    // Not known (or before migration 567): one email too many beats none.
    if (error && !columnMissing(error, 'alerted_at')) console.error('[whatsapp-held] recent alerts not read:', error.message)
    if (!error && (recent ?? []).length > 0) return 'quiet'

    if (!(await tell(held))) return 'failed'
    const { error: markError } = await db
      .from('whatsapp_held_messages').update({ alerted_at: new Date().toISOString() }).eq('message_sid', held.messageSid)
    if (markError && !columnMissing(markError, 'alerted_at')) console.error('[whatsapp-held] alert not marked as sent:', markError.message)
    return 'sent'
  } catch (e) {
    console.error('[whatsapp-held] alert failed:', e instanceof Error ? e.message : e)
    return 'failed'
  }
}

/** True when at least one channel took it. */
async function tell(held: { phoneNumber: string; reason: HoldReason }): Promise<boolean> {
  const why = held.reason === 'several_companies'
    ? 'more than one company is linked to this phone'
    : 'nothing proves which company this phone belongs to'
  const from = maskPhone(held.phoneNumber) || 'a sender without a number'
  const page = `${process.env.NEXT_PUBLIC_APP_URL || 'https://getautoura.net'}/super-admin/whatsapp-held`
  const text = `A WhatsApp message from ${from} to the shared number is waiting: ${why}. No company sees it until you assign it.`

  const jobs: Array<Promise<boolean>> = []
  const webhook = process.env.ALERT_WEBHOOK_URL
  if (webhook) {
    const body = `${text} ${page}`
    jobs.push(fetch(webhook, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: body, content: body }), signal: AbortSignal.timeout(5000),
    }).then(r => r.ok))
  }
  for (const to of (process.env.SUPER_ADMIN_EMAILS || '').split(',').map(e => e.trim()).filter(Boolean)) {
    jobs.push(sendSystemEmail({
      to, subject: 'Autoura: a WhatsApp message is waiting for a company',
      html: `<p>${text}</p><p><a href="${page}">Open the held messages</a></p>`,
    }).then(r => r.sent))
  }
  const results = await Promise.allSettled(jobs)
  for (const r of results) {
    if (r.status === 'rejected') console.error('[whatsapp-held] alert channel failed:', r.reason instanceof Error ? r.reason.message : r.reason)
  }
  const told = results.some(r => r.status === 'fulfilled' && r.value)
  if (!told) console.error('[whatsapp-held] a message is held and NO super admin was told: check SUPER_ADMIN_EMAILS and RESEND_API_KEY')
  return told
}
