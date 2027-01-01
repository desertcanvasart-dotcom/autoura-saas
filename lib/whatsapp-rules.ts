// ============================================
// May this message go? WhatsApp's rules, asked before every send
// ============================================
// docs/plans/CONVERSATIONAL-CRM.md, phase 2. lib/whatsapp.ts asks here, so no
// sender can forget:
//   - somebody who wrote STOP gets nothing until they write again;
//   - a free message goes only within 24 hours of their last one. After that
//     only an approved template does. The 24 hours run per number of ours: a
//     customer who wrote to a company's old number has not written to its new
//     one.
// It is WhatsApp's rule for everybody, a guide or a supplier included. When
// it cannot be read, nothing goes: a message to somebody who said stop cannot
// be taken back.

import { createAdminClient } from '@/lib/supabase-server'
import { isWhatsAppUserId, toConversationPhone } from '@/lib/whatsapp-phone'
import { windowState } from '@/lib/whatsapp-templates'
import { msg } from '@/lib/i18n/core'

export type RefusalCode = 'stopped' | 'window_closed' | 'check_failed' | 'bad_number'
/** `because`: for a closed window, why WhatsApp takes only a template. */
export type SendRule = { ok: true } | { ok: false; code: RefusalCode; error: string; because?: string }
/** The number a company's messages leave from; null when it is not known. */
export interface SendingNumber { number: string | null; meta: boolean }

const day = (at: string) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export const stoppedMessage = (at: string): string =>
  `They asked to stop WhatsApp messages on ${day(at)}, so nothing was sent. You can write to them on WhatsApp again once they write to you. Email and phone still work.`

/** They wrote in the last 24 hours, but to another number of the company. */
const wroteElsewhere = (state: { last_inbound_at: string | null; elsewhere_at?: string | null }): boolean =>
  !windowState(state.last_inbound_at).open && windowState(state.elsewhere_at).open

const windowBecause = (elsewhere: boolean, number: string | null): string =>
  `${elsewhere ? `They wrote to your other WhatsApp number, not to ${number ?? 'the one'} your messages go from` : 'They have not written to your WhatsApp in the last 24 hours'}, so WhatsApp delivers only an approved template`

/** The same, where a template of the company's would have gone. */
export const noTemplateMessage = (because: string, label: string): string =>
  `${because}, and you have no “${label}” template that can go here. Nothing was sent. An admin can add one in Settings → WhatsApp.`

const refuse = (code: RefusalCode, error: string) => ({ ok: false as const, code, error })

/** What whatsapp_send_state is told about it. */
export const sendingArgs = (from: SendingNumber | 'template') =>
  from !== 'template' && from.number ? { p_number: from.number, p_meta: from.meta } : {}

/**
 * `from`: the number it goes from, for the 24 hours. 'template': an approved
 * template needs no open window, only that they did not say stop.
 * `stopNotice`: the answer to their STOP, which only needs the window.
 */
export async function sendRule(tenantId: string, to: string, from: SendingNumber | 'template', stopNotice = false): Promise<SendRule> {
  const phone = toConversationPhone(to)
  if (!phone.startsWith('+') && !isWhatsAppUserId(phone)) {
    return refuse('bad_number', msg('This phone number has no country code. Save it in full, like +20 100 123 4567.'))
  }
  try {
    const { data, error } = await createAdminClient().rpc('whatsapp_send_state', { p_tenant_id: tenantId, p_phone: phone, ...sendingArgs(from) })
    const state = data?.[0]
    if (error || !state) throw new Error(error?.message ?? 'nothing came back')
    if (state.stopped_at && !stopNotice) return refuse('stopped', stoppedMessage(state.stopped_at))
    if (from !== 'template' && !windowState(state.last_inbound_at).open) {
      const because = windowBecause(wroteElsewhere(state), from.number)
      return { ...refuse('window_closed', `${because}. Nothing was sent. Send a follow-up from their chat, or use email.`), because }
    }
    return { ok: true }
  } catch (error) {
    console.error('WhatsApp rules not read — nothing sent:', (error as Error).message)
    return refuse('check_failed', msg('Autoura could not check WhatsApp’s rules for this number, so nothing was sent. Try again in a moment.'))
  }
}
