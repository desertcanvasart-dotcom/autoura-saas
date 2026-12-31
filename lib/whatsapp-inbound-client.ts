// ============================================
// A first-time WhatsApp contact becomes a client
// ============================================
// Whose client a number already is: findClient, only ever within the one
// company the message was routed to (documents audit, round 12).

import type { SupabaseClient } from '@supabase/supabase-js'
import { chatPhone } from '@/lib/whatsapp-phone'
import { findOrCreateClient } from '@/lib/clients/find-or-create-lead'

/**
 * A first-time WhatsApp contact becomes a prospect in the CRM, the way a
 * concierge brief does (lib/concierge-brief-intake.ts): name from the
 * profile, phone as the key. Needs a tenant: the company whose own number
 * was written to (migration 408), or the one an existing conversation
 * names, or the one a super admin assigned a held message to
 * (lib/whatsapp-shared-routing). Somebody whose number WhatsApp keeps back is
 * filed without one: a message that brings it adds it (migration 564).
 */
export async function createWhatsAppClient(
  supabase: Pick<SupabaseClient, 'rpc'>,
  tenantId: string,
  phoneNumber: string,
  senderName: string | null
): Promise<{ id: string; full_name: string } | null> {
  const name = (senderName || '').trim()
  const phone = chatPhone(phoneNumber)
  const known = name || phone || 'WhatsApp contact'
  const [firstName, ...rest] = name ? name.split(/\s+/) : [known]
  const lastName = rest.join(' ') || firstName
  const filed = await findOrCreateClient(supabase, tenantId, { phone }, {
    first_name: firstName,
    last_name: lastName,
    full_name: known,
    phone,
    nationality: 'Unknown',
    status: 'lead',
    client_type: 'individual',
    passport_type: 'other',
    preferred_language: 'English',
    client_source: 'whatsapp',
    vip_status: false,
  }, '❌ WhatsApp contact:')
  if (!filed) return null
  if (filed.created) console.log(`👤 New WhatsApp contact filed as client ${filed.id}`)
  return { id: filed.id, full_name: filed.full_name ?? known }
}
