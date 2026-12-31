// ============================================
// Is this WhatsApp number one of the company's suppliers?
// ============================================
// A driver or hotel who answers on the company's number is not a customer:
// their chat opens under the supplier's name, and no client, trip request or
// AI draft is made. Somebody who already is a client stays one: ask only when
// no client has the number. Server only, service role.

import type { SupabaseClient } from '@supabase/supabase-js'
import { recordsForPhone } from '@/lib/supplier-claims'
import { isWhatsAppUserId } from '@/lib/whatsapp-phone'

export interface SupplierSender { id: string; name: string }

export async function supplierSender(db: SupabaseClient, tenantId: string, phoneNumber: string): Promise<SupplierSender | null> {
  // Without a number there is nothing to know a supplier by.
  if (isWhatsAppUserId(phoneNumber)) return null
  const digits = phoneNumber.replace(/\D/g, '')
  if (digits.length < 9) return null
  const own = (await recordsForPhone(db, digits)).find(r => r.tenant_id === tenantId)
  return own ? { id: own.id, name: own.name?.trim() || phoneNumber } : null
}
