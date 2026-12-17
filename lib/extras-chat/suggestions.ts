// ============================================
// Suggestions waiting for a person
// ============================================

import type { Db } from './bookings'

export interface ExtraSuggestion {
  id: string
  booking_id: string
  channel: 'whatsapp' | 'email'
  conversation_id: string
  title: string
  words: string
  agreed: boolean
  /** The offer on the booking they said yes to. */
  extra_id: string | null
  created_at: string
}

const COLS = 'id, booking_id, channel, conversation_id, title, words, agreed, extra_id, created_at'

/**
 * Open suggestions on these bookings. A yes to an offer that has since been
 * answered, sold or withdrawn is settled, so it is left out. A read that fails
 * shows none: the extras themselves must not disappear with it.
 */
export async function openSuggestions(db: Db, tenantId: string, bookingIds?: string[]): Promise<ExtraSuggestion[]> {
  if (bookingIds && !bookingIds.length) return []
  let query = db.from('booking_extra_suggestions').select(COLS).eq('tenant_id', tenantId).eq('status', 'open')
  if (bookingIds) query = query.in('booking_id', bookingIds)
  const { data, error } = await query.order('created_at', { ascending: true }).limit(100)
  if (error) {
    console.error('extra suggestions could not be read:', error.message)
    return []
  }
  const rows = (data ?? []) as ExtraSuggestion[]
  const linked = rows.map(r => r.extra_id).filter((v): v is string => !!v)
  if (!linked.length) return rows
  const { data: offers } = await db.from('booking_extras').select('id').eq('tenant_id', tenantId).eq('status', 'offered').in('id', linked)
  const live = new Set(((offers ?? []) as Array<{ id: string }>).map(o => o.id))
  return rows.filter(r => !r.extra_id || live.has(r.extra_id))
}

/**
 * Take an open suggestion for this person. False when somebody already dealt
 * with it, so one yes in a chat cannot become two extras.
 */
export async function closeSuggestion(db: Db, o: {
  id: string; tenantId: string; bookingId: string; userId: string; as: 'added' | 'dismissed'
}): Promise<boolean> {
  const { data, error } = await db.from('booking_extra_suggestions')
    .update({ status: o.as, resolved_by: o.userId, resolved_at: new Date().toISOString() })
    .eq('id', o.id).eq('tenant_id', o.tenantId).eq('booking_id', o.bookingId).eq('status', 'open')
    .select('id')
  if (error) throw new Error(error.message)
  return Boolean(data?.length)
}

export async function reopenSuggestion(db: Db, id: string, tenantId: string): Promise<void> {
  const { error } = await db.from('booking_extra_suggestions')
    .update({ status: 'open', resolved_by: null, resolved_at: null }).eq('id', id).eq('tenant_id', tenantId)
  if (error) console.error('extra suggestion could not be reopened:', error.message)
}
