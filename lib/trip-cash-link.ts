// ============================================
// The cash holder's own link (docs/plans/TRIP-CASH.md, stage B)
// ============================================
// No login: the token is the credential (trip_cash_links, migration 546),
// like the driver's tap-link. Whoever holds it sees one person's cash on one
// booking and nothing else: not the price, not the client, not the other
// people's cash. What they add waits for the office.

import type { SupabaseClient } from '@supabase/supabase-js'
import { generateShareToken, isValidShareToken } from '@/lib/itinerary-share'
import { ROLE_LABELS, isHolderRole, type HolderRole } from '@/lib/trip-cash'
import { FLOAT_COLS, SPEND_COLS, bookingOf, receiptOver, type CashBooking } from './trip-cash-server'

export const generateCashToken = generateShareToken
export const isValidCashToken = isValidShareToken
/** Lines one person may send for one currency on one booking. */
export const MAX_HOLDER_LINES = 150

export const holderKey = (role: string, name: string) => `${role}|${name.trim().toLowerCase()}`
export const cashLinkUrl = (base: string, token: string) => `${base.replace(/\/$/, '')}/cash/${token}`

interface Float { id: string; booking_id: string; holder_role: string; holder_name: string; currency: string; planned: number | string; given: number | string; given_on: string | null; settle_how: string | null; settle_amount: number | string | null; settled_at: string | null }
interface Spend { id: string; float_id: string; spent_on: string; description: string; amount: number | string; receipt_path: string | null; entered_via: string; status: string }

export interface HolderCash {
  tenantId: string
  booking: CashBooking
  holder: { role: HolderRole; name: string }
  floats: Float[]
  spends: Spend[]
}

/** The person's cash behind a link, or null when the link is unknown, stopped, or leads nowhere. */
export async function cashOfLink(db: SupabaseClient, token: string): Promise<HolderCash | null> {
  if (!isValidCashToken(token)) return null
  const { data: link, error } = await db.from('trip_cash_links').select('tenant_id, booking_id, holder_role, holder_name')
    .eq('token', token).is('revoked_at', null).maybeSingle()
  if (error) throw new Error(`could not read the link: ${error.message}`)
  if (!link || !isHolderRole(link.holder_role)) return null
  const booking = await bookingOf(db, link.tenant_id as string, link.booking_id as string)
  if (!booking || booking.status === 'cancelled') return null
  const { data: floats, error: fErr } = await db.from('trip_cash_floats').select(FLOAT_COLS)
    .eq('tenant_id', link.tenant_id).eq('booking_id', link.booking_id).eq('holder_role', link.holder_role).order('currency')
  if (fErr) throw new Error(fErr.message)
  const mine = ((floats ?? []) as Float[]).filter(f => holderKey(f.holder_role, f.holder_name) === holderKey(link.holder_role as string, link.holder_name as string))
  if (!mine.length) return null
  const { data: spends, error: sErr } = await db.from('trip_cash_spends').select(SPEND_COLS)
    .eq('tenant_id', link.tenant_id).in('float_id', mine.map(f => f.id)).order('spent_on').order('created_at')
  if (sErr) throw new Error(sErr.message)
  return { tenantId: link.tenant_id as string, booking, holder: { role: link.holder_role, name: mine[0].holder_name }, floats: mine, spends: (spends ?? []) as Spend[] }
}

/** Everything the holder's page shows: an allowlist, built here and nowhere else. */
export async function holderView(db: SupabaseClient, c: HolderCash) {
  const [{ data: tenant }, over] = await Promise.all([
    db.from('tenants').select('company_name').eq('id', c.tenantId).maybeSingle(),
    receiptOver(db, c.tenantId),
  ])
  const n = (v: number | string | null) => Math.round(Number(v ?? 0) * 100) / 100
  return {
    company: (tenant as { company_name?: string } | null)?.company_name ?? '',
    trip: { name: c.booking.trip_name ?? '', number: c.booking.booking_number ?? '', from: c.booking.start_date, to: c.booking.end_date },
    holder: { name: c.holder.name, role: ROLE_LABELS[c.holder.role] },
    receiptOver: over,
    cash: c.floats.map(f => {
      const lines = c.spends.filter(s => s.float_id === f.id)
      const spent = n(lines.filter(s => s.status === 'accepted').reduce((t, s) => t + n(s.amount), 0))
      const waiting = n(lines.filter(s => s.status === 'waiting').reduce((t, s) => t + n(s.amount), 0))
      return { id: f.id, currency: f.currency, given: n(f.given), spent, waiting, left: n(n(f.given) - spent - waiting), settled: !!f.settled_at }
    }),
    lines: c.spends.map(s => ({
      id: s.id, currency: c.floats.find(f => f.id === s.float_id)?.currency ?? '', day: s.spent_on, what: s.description, amount: n(s.amount),
      status: s.status as 'accepted' | 'waiting' | 'rejected', theirs: s.entered_via === 'holder', receipt: !!s.receipt_path,
    })),
  }
}
export type HolderView = Awaited<ReturnType<typeof holderView>>

/**
 * The number to save on new cash when none was typed: the same person's
 * other cash on the booking first, else their record on the trip (a guide's
 * phone on the supplier line). WhatsApp receipt photos (stage C) and the
 * link's WhatsApp button need it.
 */
export function knownPhone(
  role: string, name: string,
  floats: ReadonlyArray<{ holder_role: string; holder_name: string; holder_phone: string | null }>,
  people: ReadonlyArray<{ role: string; name: string; phone: string | null }>,
): string | null {
  const key = holderKey(role, name)
  const own = floats.find(f => holderKey(f.holder_role, f.holder_name) === key && f.holder_phone?.trim())
  if (own) return own.holder_phone!.trim()
  const rec = people.find(p => holderKey(p.role, p.name) === key && p.phone?.trim())
  return rec ? rec.phone!.trim() : null
}
