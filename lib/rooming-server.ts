// ============================================
// ROOMING LISTS — reading a booking's rooms and stays (server)
// ============================================
// docs/plans/ROOMING-LISTS.md. Everything a list says is rebuilt here from the
// booking's records; the browser sends only which stay, whether to include
// passports, and an optional note.

import type { SupabaseClient } from '@supabase/supabase-js'
import { roomingHash, roomsOf, roomingWarnings, staysOf, type Room, type Stay, type StayLine, type Traveller } from './rooming'

const TRAVELLER_COLS = 'id, title, first_name, last_name, full_name, passenger_type, date_of_birth, nationality, passport_number, is_lead_passenger, room_no, room_kind, meal_preference, mobility_requirements, special_requests, created_at'
const LINE_COLS = 'id, supplier_id, supplier_name, supplier_type, service_date, status, confirmation_number, contact_email, rooming_sent_at, rooming_sent_hash'

export interface RoomingStay extends Stay {
  /** The hotel's or cruise's address on file, or null. */
  email: string | null
  /** What the list would say now, fingerprinted. */
  hash: string
  /** Sent before, and names, rooms or dates changed since (decision 6). */
  changed: boolean
}

export interface Rooming {
  booking: { id: string; number: string | null; trip_name: string | null }
  company: string | null
  travellers: Traveller[]
  rooms: Room[]
  unplaced: Traveller[]
  warnings: string[]
  stays: RoomingStay[]
}

export async function loadRooming(db: SupabaseClient, tenantId: string, bookingId: string): Promise<Rooming | null> {
  const { data: booking } = await db.from('bookings').select('id, booking_number, trip_name').eq('id', bookingId).eq('tenant_id', tenantId).maybeSingle()
  if (!booking) return null
  const [{ data: people }, { data: lines }, { data: tenant }] = await Promise.all([
    db.from('booking_passengers').select(TRAVELLER_COLS).eq('booking_id', bookingId).eq('tenant_id', tenantId)
      .order('is_lead_passenger', { ascending: false }).order('created_at', { ascending: true }),
    db.from('booking_supplier_status').select(LINE_COLS).eq('booking_id', bookingId).eq('tenant_id', tenantId).in('supplier_type', ['hotel', 'cruise']),
    db.from('tenants').select('company_name').eq('id', tenantId).maybeSingle(),
  ])
  const travellers = (people ?? []) as Traveller[]
  const { rooms, unplaced } = roomsOf(travellers)
  const allLines = (lines ?? []) as Array<StayLine & { contact_email: string | null }>
  const stays = staysOf(allLines)
  const emails = await stayEmails(db, tenantId, stays, allLines)
  return {
    booking: { id: booking.id as string, number: (booking.booking_number as string | null) ?? null, trip_name: (booking.trip_name as string | null) ?? null },
    company: (tenant?.company_name as string | null) ?? null,
    travellers,
    rooms,
    unplaced,
    warnings: roomingWarnings(rooms, unplaced),
    stays: stays.map(s => {
      const hash = roomingHash(s, rooms)
      return { ...s, email: emails.get(s.key) ?? null, hash, changed: !!s.sent_at && !!s.sent_hash && s.sent_hash !== hash }
    }),
  }
}

/** Each stay's address: its supplier's email, else the address on its first line. */
async function stayEmails(db: SupabaseClient, tenantId: string, stays: Stay[], lines: Array<StayLine & { contact_email: string | null }>): Promise<Map<string, string>> {
  const ids = [...new Set(stays.map(s => s.supplier_id).filter((x): x is string => !!x))]
  const { data } = ids.length
    ? await db.from('suppliers').select('id, email, contact_email').eq('tenant_id', tenantId).in('id', ids)
    : { data: [] as Array<{ id: string; email: string | null; contact_email: string | null }> }
  const bySupplier = new Map((data ?? []).map(s => [s.id as string, ((s.email || s.contact_email) as string | null)?.trim() || null]))
  const out = new Map<string, string>()
  for (const s of stays) {
    const lineEmail = lines.find(l => s.line_ids.includes(l.id) && l.contact_email?.trim())?.contact_email?.trim() ?? null
    const e = (s.supplier_id ? bySupplier.get(s.supplier_id) : null) ?? lineEmail
    if (e) out.set(s.key, e)
  }
  return out
}
