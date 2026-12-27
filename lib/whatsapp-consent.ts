// ============================================
// Who may be written to on WhatsApp (migration 557). Server only.
// ============================================
// Writing to a company is agreeing to hear from it; STOP ends that, until
// they write again. The database keeps every change with its date and the
// message it came from, and says whether this message changed anything, so
// "you are unsubscribed" goes once.

import { createAdminClient } from '@/lib/supabase-server'
import { isCustomerLanguage } from '@/lib/customer-language/languages'
import { stopNotice, stopRequest, type StopRequest } from '@/lib/whatsapp-stop-words'
import { chatLanguage } from '@/lib/whatsapp-template-store'
import { sendStopNotice } from '@/lib/whatsapp'

export interface Consent {
  /** They asked to stop, in this message. */
  stop: StopRequest | null
  change: 'stopped' | 'resumed' | 'first' | 'same'
}

/** Reads a stored incoming message. Throws when it could not be recorded: a STOP must not be lost. */
export async function noteConsent(tenantId: string, messageSid: string, text: string | null | undefined): Promise<Consent> {
  const stop = stopRequest(text)
  const { data, error } = await createAdminClient().rpc('note_whatsapp_consent', {
    p_tenant_id: tenantId, p_message_sid: messageSid, p_stop: !!stop, ...(stop ? { p_words: stop.words } : {}),
  })
  if (error) throw new Error(error.message)
  return { stop, change: data as Consent['change'] }
}

/** Tells them once, in the language of their words, else the client's own, else English. Never throws. */
export async function confirmStop(tenantId: string, phone: string, stop: StopRequest): Promise<void> {
  try {
    const { data } = await createAdminClient().from('tenants').select('company_name').eq('id', tenantId).maybeSingle()
    const language = stop.language ?? (await chatLanguage(tenantId, phone)) ?? 'en'
    const sent = await sendStopNotice({ tenantId, to: phone, body: stopNotice(language === 'ar' || isCustomerLanguage(language) ? language : 'en', data?.company_name ?? '') })
    if (!sent.success) console.error('WhatsApp stop notice not sent:', sent.error)
  } catch (error) {
    console.error('WhatsApp stop notice not sent:', (error as Error).message)
  }
}
