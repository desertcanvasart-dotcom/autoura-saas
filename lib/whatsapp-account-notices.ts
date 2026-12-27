// ============================================================================
// Meta's news about a company's WhatsApp account or number, in our words
// ============================================================================
// docs/plans/CONNECT-WHATSAPP.md, stage C. Three webhook fields:
//   account_update               removed, disabled, restricted, a broken rule
//   phone_number_name_update     Meta's verdict on the display name
//   phone_number_quality_update  the number was flagged
// Pure. Acting on them is lib/whatsapp-account-notices-store.
//
// Meta's own free texts are not passed on: they name IDs and apps, not what
// to do. An event we do not know gives nothing.

import { toWhatsAppE164 } from '@/lib/whatsapp-tenant'

export type NoticeKind = 'removed' | 'disabled' | 'restored' | 'restricted' | 'violation' | 'name' | 'quality'

export interface AccountNotice {
  kind: NoticeKind
  wabaId: string
  /** The one number it is about; null for the whole account. */
  number: string | null
  /** When Meta says it happened. Meta delivers a missed one again for days. */
  at: Date
  title: string
  message: string
}

const MANAGER = 'Open WhatsApp Manager from Settings → WhatsApp to see why and what to do.'

/** Only what concerns messages: Autoura makes no WhatsApp calls. */
const RESTRICTIONS: Record<string, string> = {
  RESTRICTED_ADD_PHONE_NUMBER_ACTION: 'you cannot add phone numbers',
  RESTRICTED_BIZ_INITIATED_MESSAGING: 'you cannot write first to a customer (follow-ups and other templates)',
  RESTRICTED_CUSTOMER_INITIATED_MESSAGING: 'you cannot answer customers who write to you',
  RESTRICTED_UTILITY_TEMPLATES: 'you cannot send service templates (quote ready, booking confirmed)',
}

const NAME_REASONS: Record<string, string> = {
  NAME_EMPLOYEE_ISSUE: 'it looks like a person’s name',
  NAME_INDIVIDUAL_ISSUE: 'it looks like a person’s name',
  NAME_ENDCLIENT_NOTRELATED: 'it does not match your business',
  NAME_FORMAT_UNACCEPTABLE: 'its spelling or format is not allowed',
  NAME_NOT_CONSISTENT: 'it does not match your brand elsewhere, such as on your website',
}

type Value = Record<string, unknown>
const obj = (v: unknown): Value => (v && typeof v === 'object' && !Array.isArray(v) ? v as Value : {})
const text = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '')
const seconds = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? new Date(n > 1e12 ? n : n * 1000) : null
}
const day = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

type Said = Pick<AccountNotice, 'kind' | 'title' | 'message'>

function accountUpdate(v: Value, ourAppId: string): Said | null {
  switch (text(v.event)) {
    case 'PARTNER_APP_UNINSTALLED':
      // Another app of theirs is not our business.
      if (!ourAppId || text(obj(v.waba_info).partner_app_id) !== ourAppId) return null
    // falls through
    case 'PARTNER_REMOVED':
    case 'ACCOUNT_DELETED':
      return {
        kind: 'removed', title: 'WhatsApp is disconnected',
        message: 'Autoura’s access to your WhatsApp account was removed on Meta’s side. Messages no longer go out or come in. Reconnect in Settings → WhatsApp.',
      }
    case 'DISABLED_UPDATE': {
      const ban = obj(v.ban_info)
      const state = text(Array.isArray(ban.waba_ban_state) ? ban.waba_ban_state[0] : ban.waba_ban_state)
      if (state === 'REINSTATE') return { kind: 'restored', title: 'WhatsApp works again', message: 'Meta has given your WhatsApp account back. Messages can go out again.' }
      if (state === 'SCHEDULE_FOR_DISABLE') return { kind: 'disabled', title: 'Meta will switch off your WhatsApp account', message: `Meta plans to switch off your WhatsApp account because of its rules. ${MANAGER}` }
      return state === 'DISABLE' ? { kind: 'disabled', title: 'Meta switched off your WhatsApp account', message: `Messages may not go out or come in. ${MANAGER}` } : null
    }
    case 'ACCOUNT_VIOLATION':
      return { kind: 'violation', title: 'Meta says your WhatsApp account broke a rule', message: `Meta may limit what you can send if it happens again. ${MANAGER}` }
    case 'ACCOUNT_RESTRICTION': {
      const list = (Array.isArray(v.restriction_info) ? v.restriction_info : []).map(obj)
      const known = list.filter(r => RESTRICTIONS[text(r.restriction_type)])
      if (!known.length) return null
      const said = known.map(r => {
        const until = seconds(r.expiration)
        return RESTRICTIONS[text(r.restriction_type)] + (until ? `, until ${day(until)}` : '')
      })
      return { kind: 'restricted', title: 'Meta limited your WhatsApp account', message: `For now ${said.join('; ')}. ${MANAGER}` }
    }
  }
  return null
}

function nameUpdate(v: Value): Said | null {
  const name = text(v.requested_verified_name).replace(/\s+/g, ' ').slice(0, 80)
  const called = name ? `“${name}”` : 'your display name'
  if (v.decision === 'APPROVED') return { kind: 'name', title: 'Meta approved your WhatsApp name', message: `Customers can now see ${called}.` }
  if (v.decision !== 'REJECTED') return null
  const why = NAME_REASONS[text(v.rejection_reason)]
  return { kind: 'name', title: 'Meta refused your WhatsApp name', message: `Meta did not accept ${called}${why ? `: ${why}` : ''}. Change it in WhatsApp Manager; the link is in Settings → WhatsApp.` }
}

function qualityUpdate(v: Value): Said | null {
  // Meta's pages disagree on whether FLAGGED is still sent; the rest is about limits going up.
  if (v.event !== 'FLAGGED') return null
  return { kind: 'quality', title: 'Your WhatsApp quality is low', message: 'Too many people blocked or reported your messages. Send fewer first messages, and only to people who asked, or Meta will limit your number.' }
}

export function readAccountNotices(payload: unknown, ourAppId: string = text(process.env.META_APP_ID)): AccountNotice[] {
  const out: AccountNotice[] = []
  const entries = obj(payload).entry
  for (const entry of (Array.isArray(entries) ? entries : []).map(obj)) {
    for (const change of (Array.isArray(entry.changes) ? entry.changes : []).map(obj)) {
      const v = obj(change.value)
      const said = change.field === 'account_update' ? accountUpdate(v, ourAppId)
        : change.field === 'phone_number_name_update' ? nameUpdate(v)
        : change.field === 'phone_number_quality_update' ? qualityUpdate(v) : null
      if (!said) continue
      // For PARTNER_* events the envelope's ID is a business, not the
      // account: only waba_info names the account.
      const inside = text(obj(v.waba_info).waba_id)
      const wabaId = inside || (text(v.event).startsWith('PARTNER_') ? '' : text(entry.id))
      if (!/^\d+$/.test(wabaId)) continue
      const about = text(v.display_phone_number) || text(v.phone_number)
      const number = toWhatsAppE164(about)
      // About one number we cannot read: not told to anybody rather than to everybody.
      if (about && !number) continue
      out.push({ ...said, wabaId, number, at: seconds(entry.time) ?? new Date() })
    }
  }
  return out
}
