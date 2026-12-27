// ============================================
// May this message go? WhatsApp's rules, asked before every send
// ============================================
// docs/plans/CONVERSATIONAL-CRM.md, phase 2. lib/whatsapp.ts asks here, so no
// sender can forget:
//   - somebody who wrote STOP gets nothing until they write again;
//   - a free message goes only within 24 hours of their last one. After that
//     only an approved template does.
// It is WhatsApp's rule for everybody, a guide or a supplier included. When
// it cannot be read, nothing goes: a message to somebody who said stop cannot
// be taken back.

import { createAdminClient } from '@/lib/supabase-server'
import { toConversationPhone } from '@/lib/whatsapp-phone'
import { windowState } from '@/lib/whatsapp-templates'

export type RefusalCode = 'stopped' | 'window_closed' | 'check_failed' | 'bad_number'
export type SendRule = { ok: true } | { ok: false; code: RefusalCode; error: string }

const day = (at: string) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export const stoppedMessage = (at: string): string =>
  `They asked to stop WhatsApp messages on ${day(at)}, so nothing was sent. You can write to them on WhatsApp again once they write to you. Email and phone still work.`
export const WINDOW_CLOSED_MESSAGE =
  'They have not written to your WhatsApp in the last 24 hours, so WhatsApp delivers only an approved template. Nothing was sent. Send a follow-up from their chat, or use email.'

/** The same, where a template of the company's would have gone. */
export const noTemplateMessage = (label: string): string =>
  `They have not written to your WhatsApp in the last 24 hours, so WhatsApp delivers only an approved template, and you have no “${label}” template that can go here. Nothing was sent. An admin can add one in Settings → WhatsApp.`

const refuse = (code: RefusalCode, error: string): SendRule => ({ ok: false, code, error })

/** `template`: an approved template needs no open window, only that they did not say stop. */
export async function sendRule(tenantId: string, to: string, template = false): Promise<SendRule> {
  const phone = toConversationPhone(to)
  if (!phone.startsWith('+')) {
    return refuse('bad_number', 'This phone number has no country code. Save it in full, like +20 100 123 4567.')
  }
  try {
    const { data, error } = await createAdminClient().rpc('whatsapp_send_state', { p_tenant_id: tenantId, p_phone: phone })
    const state = data?.[0]
    if (error || !state) throw new Error(error?.message ?? 'nothing came back')
    if (state.stopped_at) return refuse('stopped', stoppedMessage(state.stopped_at))
    if (!template && !windowState(state.last_inbound_at).open) return refuse('window_closed', WINDOW_CLOSED_MESSAGE)
    return { ok: true }
  } catch (error) {
    console.error('WhatsApp rules not read — nothing sent:', (error as Error).message)
    return refuse('check_failed', 'Autoura could not check WhatsApp’s rules for this number, so nothing was sent. Try again in a moment.')
  }
}
