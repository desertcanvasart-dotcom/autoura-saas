// ============================================================================
// Acting on Meta's news about a company's own WhatsApp account. Server only.
// ============================================================================
// Only a company that connected its own account is told, and only about that
// account: the platform's accounts belong to no company. Its owners and
// admins get it in the bell and on their phone.
//
// Throws when it could not be read or saved; the webhook then asks Meta to
// deliver it again.

import { createAdminClient } from '@/lib/supabase-server'
import { notifyTeam } from '@/lib/notifications'
import { toWhatsAppE164 } from '@/lib/whatsapp-tenant'
import { connectionStillWorks } from '@/lib/whatsapp-signup'
import type { AccountNotice } from '@/lib/whatsapp-account-notices'

/** On the card, above its Reconnect button. */
const REMOVED = 'Autoura’s access to your WhatsApp account was removed on Meta’s side. Messages no longer go out or come in. Press Reconnect to connect it again.'

const WHATSAPP_ADMINS = ['owner', 'admin']

export async function applyAccountNotice(notice: AccountNotice): Promise<void> {
  const db = createAdminClient()
  const { data, error } = await db.from('whatsapp_connections')
    .select('tenant_id, state, number, phone_number_id, connected_at, access_token_sealed').eq('waba_id', notice.wabaId)
  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') return
    throw new Error(`WhatsApp notice lookup: ${error.message}`)
  }

  for (const row of data ?? []) {
    if (row.state === 'pending') continue
    if (notice.number && toWhatsAppE164(row.number) !== notice.number) continue
    // From before this connection: Meta delivers a missed notice again for
    // days, and an old removal must not stop a number connected since.
    // Meta's time is in whole seconds.
    if (row.connected_at && notice.at.getTime() + 1000 <= new Date(row.connected_at).getTime()) continue

    let { title, message } = notice
    if (notice.kind === 'removed' && await connectionStillWorks(row)) {
      title = 'Check your WhatsApp connection'
      message = 'Meta told us that access to your WhatsApp account was removed, but your number still answers. Please look at it in Settings → WhatsApp.'
    } else if (notice.kind === 'removed') {
      const { error: failed } = await db.from('whatsapp_connections')
        .update({ state: 'needs_attention', problem: REMOVED, updated_at: new Date().toISOString() })
        // By its token too: a reconnection at this very moment has a new one.
        .eq('tenant_id', row.tenant_id).eq('access_token_sealed', row.access_token_sealed ?? '')
      if (failed) throw new Error(`WhatsApp removal not saved: ${failed.message}`)
    }
    // One bell item per kind and company; a newer one replaces it.
    await notifyTeam({
      tenant_id: row.tenant_id, dedupe_key: `wa-account:${row.tenant_id}:${notice.kind}`, type: 'whatsapp_account',
      title, message, link: '/settings/whatsapp', roles: WHATSAPP_ADMINS,
    })
  }
  console.log('WhatsApp account notice from Meta:', { kind: notice.kind, companies: (data ?? []).length })
}
