// What Meta's sign-up window tells the page that opened it (Embedded Signup,
// version 5). Pure: the card (components/whatsapp/ConnectWhatsAppCard.tsx) and
// the tests import it. Nothing here is trusted: the server asks Meta again.

/** FB.login's options. Version is fixed, so Meta's next one changes nothing by itself. */
import { ENGLISH, msg, type Words } from '@/lib/i18n/core'

export function signupOptions(configId: string) {
  return {
    config_id: configId,
    response_type: 'code',
    override_default_response_type: true,
    extras: {
      version: 'v5',
      setup: {},
      // On by default in version 5. Numbers already in the WhatsApp Business
      // app come later (plan, D3).
      features: [{ name: 'whatsapp_business_app_onboarding', enabled: false }],
    },
  }
}

export type WindowMessage =
  | { outcome: 'finish'; phoneNumberId: string | null }
  | { outcome: 'business_app' }
  | { outcome: 'cancel'; step: string | null }
  | { outcome: 'error'; errorCode: string | null; sessionId: string | null }

/** https://facebook.com or a page under it. "evilfacebook.com" ends the same way, so the end alone is not enough. */
export function isMetaOrigin(origin: string): boolean {
  try {
    const { protocol, hostname } = new URL(origin)
    return protocol === 'https:' && (hostname === 'facebook.com' || hostname.endsWith('.facebook.com'))
  } catch {
    return false
  }
}

const text = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : null)

/** The message as one of four outcomes; null for anything that is not Meta's sign-up. */
export function readWindowMessage(origin: string, raw: unknown): WindowMessage | null {
  if (!isMetaOrigin(origin)) return null
  let message = raw
  if (typeof raw === 'string') {
    try { message = JSON.parse(raw) } catch { return null }
  }
  const m = message as { type?: unknown; event?: unknown; data?: Record<string, unknown> } | null
  if (!m || typeof m !== 'object' || m.type !== 'WA_EMBEDDED_SIGNUP') return null
  const data = m.data ?? {}
  if (m.event === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING' || data.is_on_biz_app === true) return { outcome: 'business_app' }
  if (m.event === 'ERROR' || data.error_message) return { outcome: 'error', errorCode: text(data.error_code), sessionId: text(data.session_id) }
  if (m.event === 'CANCEL') return { outcome: 'cancel', step: text(data.current_step) }
  if (typeof m.event === 'string' && m.event.startsWith('FINISH')) return { outcome: 'finish', phoneNumberId: text(data.phone_number_id) }
  return null
}

const STEPS: Record<string, string> = {
  ASSET_SELECTION: msg('choosing the business account'),
  ASSET_CREATION: msg('choosing the business account'),
  PHONE_NUMBER_SETUP: msg('adding the phone number'),
  PHONE_NUMBER_VERIFICATION: msg('entering the code Meta sent'),
  SAVE: msg('the last page'),
}

/** What to say when the window closed without connecting. */
export function stoppedMessage(message: WindowMessage | null, t: Words['t'] = ENGLISH.t): string {
  if (message?.outcome === 'error') return t('Meta could not finish the sign-up. Nothing was saved. Please try again in a few minutes.')
  const step = message?.outcome === 'cancel' && message.step ? STEPS[message.step] : undefined
  return step
    ? t('Meta’s window was closed at this step: {step}. Nothing was saved. You can start again when you are ready.', { step: t(step) })
    : t('Meta’s window was closed before the end. Nothing was saved. You can start again when you are ready.')
}

export const BUSINESS_APP_MESSAGE = msg(
  'This number is used in the WhatsApp Business app on a phone. Autoura cannot connect those yet: please use a new number.')
