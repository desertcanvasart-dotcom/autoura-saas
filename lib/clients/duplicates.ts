// ============================================
// Clients who look like the same person
// ============================================
// The database finds pairs who share an email or a number (duplicate_clients,
// migration 555); here they become groups. The app only suggests: an owner or
// admin picks the record to keep, or says they are different people.

import { msg } from '@/lib/i18n/core'

export interface DuplicatePair { client_a: string; client_b: string; same_email: boolean; same_phone: boolean }

export interface DuplicateClient {
  id: string
  name: string
  email: string | null
  phone: string | null
  whatsapp: string | null
  status: string | null
  createdAt: string | null
  bookings: number
  quotes: number
  chats: number
}

export interface DuplicateGroup { why: string; clients: DuplicateClient[] }

/** Pairs that touch are one group: A with B, B with C. */
export function groupPairs(pairs: readonly DuplicatePair[]): Array<{ ids: string[]; email: boolean; phone: boolean }> {
  const groups: Array<{ ids: Set<string>; email: boolean; phone: boolean }> = []
  for (const p of pairs) {
    const touching = groups.filter(g => g.ids.has(p.client_a) || g.ids.has(p.client_b))
    const merged = {
      ids: new Set([p.client_a, p.client_b, ...touching.flatMap(g => [...g.ids])]),
      email: p.same_email || touching.some(g => g.email),
      phone: p.same_phone || touching.some(g => g.phone),
    }
    for (const g of touching) groups.splice(groups.indexOf(g), 1)
    groups.push(merged)
  }
  return groups.map(g => ({ ...g, ids: [...g.ids] }))
}

export const whySame = (g: { email: boolean; phone: boolean }) =>
  g.email && g.phone ? msg('Same email and phone number') : g.email ? msg('Same email') : msg('Same phone number')

/** The record to keep, suggested first: the one with the most bookings, then quotes, then the oldest. */
export function suggestedFirst(clients: readonly DuplicateClient[]): DuplicateClient[] {
  return [...clients].sort((a, b) =>
    b.bookings - a.bookings || b.quotes - a.quotes || (a.createdAt ?? '').localeCompare(b.createdAt ?? ''))
}
