// ============================================
// Which trip a conversation is about
// ============================================
// The customer's bookings that can still be added to: not cancelled, not over.
// The conversation's own client first; a phone number or address only when the
// conversation names nobody. Every read is limited to the company.

import { conversationPhoneKeys } from '@/lib/whatsapp-phone'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the session's client, the service role's, or a test's
export type Db = { from(table: string): any }

export interface ChatBooking {
  id: string
  booking_number: string | null
  trip_name: string | null
  start_date: string | null
  end_date: string | null
  itinerary_id: string | null
  status: string | null
}

export interface ChatCustomer {
  clientId?: string | null
  phone?: string | null
  email?: string | null
}

export async function clientIdsFor(db: Db, tenantId: string, who: ChatCustomer): Promise<string[]> {
  if (who.clientId) return [who.clientId]
  const ids = new Set<string>()
  const add = (rows: Array<{ id: string }> | null | undefined) => rows?.forEach(r => ids.add(r.id))
  const phones = conversationPhoneKeys(who.phone)
  if (phones.length) {
    for (const column of ['phone', 'whatsapp']) {
      const { data } = await db.from('clients').select('id').eq('tenant_id', tenantId).in(column, phones).limit(5)
      add(data)
    }
  }
  const email = who.email?.trim().toLowerCase()
  if (email && /^[^\s@]+@[^\s@]+$/.test(email)) {
    // ilike, with its wildcards taken literally: addresses are stored as typed.
    const { data } = await db.from('clients').select('id').eq('tenant_id', tenantId)
      .ilike('email', email.replace(/[\\%_]/g, '\\$&')).limit(5)
    add(data)
  }
  return [...ids]
}

/** Soonest first. */
export async function chatBookings(db: Db, tenantId: string, who: ChatCustomer, today: string): Promise<ChatBooking[]> {
  const clients = await clientIdsFor(db, tenantId, who)
  if (!clients.length) return []
  const { data, error } = await db
    .from('bookings')
    .select('id, booking_number, trip_name, start_date, end_date, itinerary_id, status')
    .eq('tenant_id', tenantId)
    .in('client_id', clients)
    .gte('end_date', today)
    .not('status', 'in', '(cancelled,completed)')
    .order('start_date', { ascending: true })
    .limit(5)
  if (error) throw new Error(error.message)
  return (data ?? []) as ChatBooking[]
}
