// ============================================
// Whose client an inbound WhatsApp number is
// ============================================
// The webhook matched the sender's phone against EVERY tenant's clients and
// linked the hit into the conversation whatever its tenant, so tenant A's
// thread got tenant B's client, name and history (documents audit, round 12).
// The webhook now looks only inside the conversation's tenant when there is
// one; this picks from what it found. A number that more than one tenant has
// on file is nobody's to guess — no client.

export interface InboundClientMatch {
  id: string
  full_name: string | null
  tenant_id: string
}

export function pickInboundClient(matches: readonly InboundClientMatch[]): InboundClientMatch | null {
  if (matches.length === 0) return null
  const tenants = new Set(matches.map(m => m.tenant_id))
  return tenants.size === 1 ? matches[0] : null
}

/**
 * A first-time WhatsApp contact becomes a prospect in the CRM, the way a
 * concierge brief does (lib/concierge-brief-intake.ts): name from the
 * profile, phone as the key. Needs a tenant: the company whose own number
 * was written to (migration 408), or the one an existing conversation
 * names, or the one a super admin assigned a held message to
 * (lib/whatsapp-shared-routing).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function createWhatsAppClient(
  supabase: any,
  tenantId: string,
  phoneNumber: string,
  senderName: string | null
): Promise<{ id: string; full_name: string } | null> {
  const name = (senderName || '').trim()
  const [first, ...rest] = name ? name.split(/\s+/) : [phoneNumber]
  const firstName = first || phoneNumber
  const lastName = rest.join(' ') || firstName
  const { data, error } = await supabase
    .from('clients')
    .insert({
      tenant_id: tenantId,
      first_name: firstName,
      last_name: lastName,
      full_name: name || phoneNumber,
      phone: phoneNumber,
      nationality: 'Unknown',
      status: 'lead',
      client_type: 'individual',
      passport_type: 'other',
      preferred_language: 'English',
      client_source: 'whatsapp',
      vip_status: false,
    })
    .select('id, full_name')
    .single()
  if (error) {
    console.error('❌ Could not create client for WhatsApp contact:', error.message)
    return null
  }
  const fullName = data.full_name ?? (name || phoneNumber)
  console.log(`👤 New WhatsApp contact filed as client ${data.id}`)
  return { id: data.id, full_name: fullName }
}
