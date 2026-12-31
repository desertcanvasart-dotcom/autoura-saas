// ============================================
// ROOMING LISTS — the pure parts (docs/plans/ROOMING-LISTS.md)
// ============================================
// One room plan for the whole trip (a room number per traveller and the
// room's type), printed per hotel or Nile cruise with that stay's own dates.
// Pure so the screen, the email and the tests build the same list.

import { ENGLISH, msg, type Words } from '@/lib/i18n/core'

export const ROOM_KINDS = ['double', 'twin', 'single', 'triple', 'family'] as const
export type RoomKind = (typeof ROOM_KINDS)[number]
export const ROOM_KIND_LABEL: Record<RoomKind, string> = {
  double: msg('Double'), twin: msg('Twin'), single: msg('Single'), triple: msg('Triple'), family: msg('Family'),
}
export const isRoomKind = (v: unknown): v is RoomKind => typeof v === 'string' && (ROOM_KINDS as readonly string[]).includes(v)

export interface Traveller {
  id: string
  title: string | null
  first_name: string | null
  last_name: string | null
  full_name: string | null
  passenger_type: string | null
  date_of_birth: string | null
  nationality: string | null
  passport_number: string | null
  is_lead_passenger: boolean | null
  room_no: number | null
  room_kind: string | null
  meal_preference: string | null
  mobility_requirements: string | null
  special_requests: string | null
  created_at?: string | null
}

export interface Placement { id: string; room_no: number | null; room_kind: RoomKind | null }

const isChild = (t: Pick<Traveller, 'passenger_type'>) => t.passenger_type === 'child' || t.passenger_type === 'infant'
const isInfant = (t: Pick<Traveller, 'passenger_type'>) => t.passenger_type === 'infant'
const surname = (t: Traveller) => (t.last_name ?? '').trim().toLowerCase()

const NO_NAME = msg('Guest {n} (name to come)')

/** "Mr John Smith", or "Guest 3 (name to come)" when the name isn't known yet. */
export function guestName(t: Traveller, n: number, words: Words = ENGLISH): string {
  const name = [t.first_name, t.last_name].map(x => (x ?? '').trim()).filter(Boolean).join(' ') || (t.full_name ?? '').trim()
  if (!name || /^(tbc|tba|guest|traveller|passenger)\s*\d*$/i.test(name)) return words.t(NO_NAME, { n })
  return [t.title?.trim(), name].filter(Boolean).join(' ')
}

/** The type a room of these people would usually be: by how many sleep in it (a baby in a cot doesn't count). */
export function kindFor(people: Traveller[]): RoomKind {
  const beds = people.filter(p => !isInfant(p))
  if (beds.length <= 1) return 'single'
  if (beds.length === 2) {
    const [a, b] = beds
    return surname(a) && surname(a) === surname(b) ? 'double' : 'twin'
  }
  return beds.length === 3 ? 'triple' : 'family'
}

/**
 * A first room plan (decision 3): grown-ups sharing a last name together in
 * twos, the others in pairs in the order they were added, one single when
 * the number is odd; children (and babies) with a grown-up of their last
 * name, else with the lead traveller. The person changes it before saving.
 */
export function suggestRooms(travellers: readonly Traveller[]): Placement[] {
  const order = [...travellers].sort((a, b) =>
    Number(!!b.is_lead_passenger) - Number(!!a.is_lead_passenger) || String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')))
  const adults = order.filter(t => !isChild(t))
  const children = order.filter(isChild)
  const rooms: Traveller[][] = []
  const placed = new Set<string>()

  // Couples: two grown-ups sharing a last name.
  const bySurname = new Map<string, Traveller[]>()
  for (const a of adults) {
    const k = surname(a)
    if (!k) continue
    bySurname.set(k, [...(bySurname.get(k) ?? []), a])
  }
  for (const group of bySurname.values()) {
    for (let i = 0; i + 1 < group.length; i += 2) {
      rooms.push([group[i], group[i + 1]])
      placed.add(group[i].id); placed.add(group[i + 1].id)
    }
  }
  // The rest in pairs, in order; one single when odd.
  const rest = adults.filter(a => !placed.has(a.id))
  for (let i = 0; i < rest.length; i += 2) rooms.push(rest.slice(i, i + 2))
  // Children with a grown-up of their name, else with the lead's room.
  for (const c of children) {
    const own = rooms.find(r => r.some(p => !isChild(p) && surname(p) && surname(p) === surname(c)))
    const room = own ?? rooms[0]
    if (room) room.push(c)
    else rooms.push([c])
  }
  rooms.sort((a, b) => Math.min(...a.map(p => order.indexOf(p))) - Math.min(...b.map(p => order.indexOf(p))))
  return rooms.flatMap((r, i) => r.map(p => ({ id: p.id, room_no: i + 1, room_kind: kindFor(r) })))
}

export interface Room { no: number; kind: RoomKind; guests: Traveller[] }

/** The rooms as saved, in number order, and anyone not in a room yet. */
export function roomsOf(travellers: readonly Traveller[]): { rooms: Room[]; unplaced: Traveller[] } {
  const byNo = new Map<number, Traveller[]>()
  const unplaced: Traveller[] = []
  for (const t of travellers) {
    if (t.room_no && t.room_no > 0) byNo.set(t.room_no, [...(byNo.get(t.room_no) ?? []), t])
    else unplaced.push(t)
  }
  const rooms = [...byNo.entries()].sort(([a], [b]) => a - b).map(([no, guests]) => {
    const said = guests.map(g => g.room_kind).find(isRoomKind)
    return { no, kind: said ?? kindFor(guests), guests: [...guests].sort((a, b) => Number(isChild(a)) - Number(isChild(b))) }
  })
  return { rooms, unplaced }
}

// ---------- the stays ----------

export interface StayLine {
  id: string
  supplier_id: string | null
  supplier_name: string | null
  supplier_type: string | null
  service_date: string | null
  status: string | null
  confirmation_number: string | null
  rooming_sent_at: string | null
  rooming_sent_hash: string | null
}

export interface Stay {
  key: string
  kind: 'hotel' | 'cruise'
  name: string
  supplier_id: string | null
  check_in: string | null
  check_out: string | null
  nights: number
  confirmation: string | null
  line_ids: string[]
  /** When this stay's list was last sent (the earliest line's, if they differ: the stay counts as sent only when every night was). */
  sent_at: string | null
  sent_hash: string | null
}

const addDay = (iso: string, n = 1) => {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/**
 * The booking's hotel and cruise stays: one per run of consecutive nights
 * with the same supplier. Lines not needed (cancelled) are left out.
 */
export function staysOf(lines: readonly StayLine[]): Stay[] {
  const nights = lines
    .filter(l => (l.supplier_type === 'hotel' || l.supplier_type === 'cruise') && l.status !== 'cancelled')
    .sort((a, b) => (a.service_date ?? '').localeCompare(b.service_date ?? ''))
  const who = (l: StayLine) => l.supplier_id ?? `name:${(l.supplier_name ?? '').trim().toLowerCase()}`
  const stays: Array<{ lines: StayLine[] }> = []
  for (const l of nights) {
    const run = stays.find(s => {
      const last = s.lines[s.lines.length - 1]
      return who(last) === who(l) && last.supplier_type === l.supplier_type && !!last.service_date && !!l.service_date
        && (addDay(last.service_date) === l.service_date || last.service_date === l.service_date)
    })
    if (run) run.lines.push(l)
    else stays.push({ lines: [l] })
  }
  return stays.map(({ lines: ls }) => {
    const first = ls[0]
    const dates = [...new Set(ls.map(l => l.service_date).filter((d): d is string => !!d))].sort()
    const sent = ls.map(l => l.rooming_sent_at)
    return {
      key: `${first.supplier_type}:${who(first)}:${dates[0] ?? first.id}`,
      kind: first.supplier_type === 'cruise' ? 'cruise' as const : 'hotel' as const,
      name: (first.supplier_name ?? '').trim() || (first.supplier_type === 'cruise' ? 'Nile cruise' : 'Hotel'),
      supplier_id: first.supplier_id,
      check_in: dates[0] ?? null,
      check_out: dates.length ? addDay(dates[dates.length - 1]) : null,
      nights: dates.length,
      confirmation: ls.map(l => l.confirmation_number?.trim()).find(Boolean) ?? null,
      line_ids: ls.map(l => l.id),
      sent_at: sent.every(Boolean) ? [...sent].sort()[0] : null,
      sent_hash: sent.every(Boolean) && new Set(ls.map(l => l.rooming_sent_hash)).size === 1 ? first.rooming_sent_hash : null,
    }
  })
}

// ---------- the list ----------

export interface ListOptions {
  /** Decision 4: passport, nationality and date of birth, only when ticked. */
  passports: boolean
  /** The booking's number, for the hotel's reference. */
  reference: string | null
  /** A note for this hotel only (a different room plan for one night…). */
  note?: string
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** "Sat 14 Mar 2027", the same everywhere. */
export function longDate(iso: string | null | undefined): string {
  if (!iso || !/^\d{4}-\d\d-\d\d/.test(iso)) return ''
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`)
  return Number.isNaN(d.getTime()) ? '' : `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

/** What a hotel needs to know about one guest, beyond the name. */
function guestExtras(t: Traveller, o: ListOptions): string[] {
  const out: string[] = []
  if (t.passenger_type === 'child') out.push(t.date_of_birth ? `child, born ${t.date_of_birth}` : 'child')
  if (t.passenger_type === 'infant') out.push('baby, needs a cot')
  if (o.passports) {
    if (t.nationality?.trim()) out.push(t.nationality.trim())
    if (t.passport_number?.trim()) out.push(`passport ${t.passport_number.trim()}`)
    if (t.date_of_birth && t.passenger_type !== 'child') out.push(`born ${t.date_of_birth}`)
  }
  return out
}

/** Requests a hotel should see: meals, mobility, anything asked. Medical details stay with the company. */
function requests(guests: Traveller[], number: (t: Traveller) => number): string[] {
  const out: string[] = []
  for (const g of guests) {
    const said = [g.meal_preference, g.mobility_requirements, g.special_requests].map(x => (x ?? '').trim()).filter(Boolean)
    if (said.length) out.push(`${guestName(g, number(g))}: ${said.join('; ')}`)
  }
  return out
}

/** Every guest's number in the list (for "Guest 3"), in room order. */
function numbering(rooms: Room[]): (t: Traveller) => number {
  const ids = rooms.flatMap(r => r.guests.map(g => g.id))
  return t => ids.indexOf(t.id) + 1
}

/** The list as plain text: the email's body and the WhatsApp message. */
export function roomingText(stay: Stay, rooms: Room[], o: ListOptions, company: string | null): string {
  const n = numbering(rooms)
  const guests = rooms.reduce((s, r) => s + r.guests.length, 0)
  const lines = [
    `Rooming list: ${stay.name}`,
    o.reference ? `Our reference: ${o.reference}` : null,
    stay.confirmation ? `Your confirmation: ${stay.confirmation}` : null,
    `${stay.kind === 'cruise' ? 'Embarkation' : 'Check-in'}: ${longDate(stay.check_in)}`,
    `${stay.kind === 'cruise' ? 'Disembarkation' : 'Check-out'}: ${longDate(stay.check_out)}${stay.nights ? ` (${stay.nights} night${stay.nights === 1 ? '' : 's'})` : ''}`,
    `${rooms.length} ${stay.kind === 'cruise' ? 'cabin' : 'room'}${rooms.length === 1 ? '' : 's'}, ${guests} guest${guests === 1 ? '' : 's'}`,
    '',
  ]
  for (const r of rooms) {
    lines.push(`${stay.kind === 'cruise' ? 'Cabin' : 'Room'} ${r.no}: ${ROOM_KIND_LABEL[r.kind]}`)
    for (const g of r.guests) {
      const extra = guestExtras(g, o)
      lines.push(`  ${guestName(g, n(g))}${extra.length ? ` (${extra.join(', ')})` : ''}`)
    }
  }
  const asked = requests(rooms.flatMap(r => r.guests), n)
  if (asked.length) lines.push('', 'Requests:', ...asked.map(a => `  ${a}`))
  if (o.note?.trim()) lines.push('', `Note: ${o.note.trim()}`)
  if (company?.trim()) lines.push('', company.trim())
  return lines.filter((l): l is string => l !== null).join('\n')
}

/** What would change for the hotel: the stay's dates and the rooms with their guests' names. */
export function roomingHash(stay: Pick<Stay, 'check_in' | 'check_out'>, rooms: Room[]): string {
  const n = numbering(rooms)
  const text = [stay.check_in, stay.check_out, ...rooms.map(r => `${r.no}:${r.kind}:${r.guests.map(g => `${guestName(g, n(g))}/${g.passenger_type ?? ''}`).join(',')}`)].join('|')
  // FNV-1a: a short fingerprint, the same on the server and in the browser.
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return h.toString(16).padStart(8, '0')
}

/** Why a list shouldn't go yet, as warnings (decision 8: it may still be sent). */
export function roomingWarnings(rooms: Room[], unplaced: Traveller[], { tn }: Words = ENGLISH): string[] {
  const out: string[] = []
  if (unplaced.length) out.push(tn(unplaced.length, { one: '{count} traveller is not in a room yet.', other: '{count} travellers are not in a room yet.' }))
  const n = numbering(rooms)
  const unnamed = rooms.flatMap(r => r.guests).filter(g => guestName(g, n(g)).endsWith('(name to come)')).length
  if (unnamed) out.push(tn(unnamed, { one: '{count} name is still to come.', other: '{count} names are still to come.' }))
  return out
}
