// Which WhatsApp account (WABA) a company's templates live in, and whether it
// may see and create them (Settings › WhatsApp › Templates). Server only.
//
// White-label rule: a company sees only its own number's account. A company
// on the shared Autoura number would see every other company's templates
// there, so that account is the Autoura team's (super admins) until the
// company connects its own number.

import { msg } from '@/lib/i18n/core'
import { createAdminClient } from '@/lib/supabase-server'
import { isConfirmedSuperAdmin } from '@/lib/super-admin-shared'
import { connectionForTenant, connectionToken } from '@/lib/whatsapp-connection'
import { listMetaPhoneNumbers, metaBusinessAccountIds } from '@/lib/whatsapp-meta-numbers'
import { sharedWhatsAppNumber, toWhatsAppE164 } from '@/lib/whatsapp-tenant'

export type TemplateAccount =
  /** `ownToken`: the company's own connection's. Server only: never in an answer to the browser. */
  | { available: true; wabaId: string; number: string; shared: boolean; ownToken?: string }
  | { available: false; reason: string }

export async function templateAccountFor(
  tenantId: string,
  user: { email?: string | null; email_confirmed_at?: string | null } | null | undefined,
): Promise<TemplateAccount> {
  try {
    const connection = await connectionForTenant(tenantId)
    if (connection) {
      return { available: true, wabaId: connection.wabaId, number: connection.number, shared: false, ownToken: connectionToken(connection) }
    }
  } catch (error) {
    return { available: false, reason: (error as Error).message }
  }
  if (!process.env.META_WHATSAPP_ACCESS_TOKEN || metaBusinessAccountIds().length === 0) {
    return { available: false, reason: msg('WhatsApp templates need the Meta connection, which is not set up yet.') }
  }
  const { data } = await createAdminClient().from('tenants').select('whatsapp_number').eq('id', tenantId).maybeSingle()
  const own = toWhatsAppE164((data as { whatsapp_number?: string | null } | null)?.whatsapp_number)
  const shared = !own
  if (shared && !isConfirmedSuperAdmin(user)) {
    return { available: false, reason: msg('Your company sends from the shared Autoura number, whose templates the Autoura team manages. You can create your own once your company has its own WhatsApp number.') }
  }
  const number = own ?? sharedWhatsAppNumber()
  let found
  try {
    found = number ? (await listMetaPhoneNumbers()).find(n => n.number === number) : undefined
  } catch (error) {
    return { available: false, reason: `Could not reach Meta: ${(error as Error).message}` }
  }
  if (found) return { available: true, wabaId: found.wabaId, number: found.number, shared }
  return { available: false, reason: `${number ?? 'This number'} is not in the Meta WhatsApp account yet.` }
}
