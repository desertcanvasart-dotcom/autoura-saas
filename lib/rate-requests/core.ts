// ============================================
// RATE REQUESTS — the pure parts (docs/plans/AGENT-RATE-REQUESTS.md)
// ============================================
// An email asking a hotel or a Nile cruise for its rate and availability,
// sent from an itinerary's Accommodation task. Everything here is pure so the
// dialog's preview and the server's send build the same email, and so the
// reply matching and deadlines can be tested without a database.

import { msg } from '@/lib/i18n/core'

export type RateRequestKind = 'hotel' | 'cruise' | 'transport' | 'guide'
/** Where the supplier asked is recorded: a hotel or ship rate, or (transport and guides) the supplier itself. */
export type RateTable = 'accommodation_rates' | 'nile_cruises' | 'suppliers'
/** Transport and guides: one request per supplier per trip, listing their lines or days. */
export const isServiceKind = (k: string): k is 'transport' | 'guide' => k === 'transport' || k === 'guide'
export type RateChannel = 'email' | 'whatsapp'
export type RateRequestStatus = 'sent' | 'answered' | 'no_reply' | 'declined' | 'cancelled'

/** What is asked, filled from the itinerary and editable before sending. */
export interface RateRequestDetails {
  check_in: string | null
  check_out: string | null
  nights: number | null
  guests: number | null
  /** Rooms or cabins, in words: "2 double rooms". For transport, the vehicle; for a guide, the language. */
  room_details: string
  meal_plan: string
  /** Transport and guides: each line or day asked about, rebuilt from the itinerary (never typed). */
  services?: ServiceAsk[]
}

/** One transport line or guide day, as the supplier reads it. */
export interface ServiceAsk {
  date: string | null
  city: string | null
  what: string
}

/** One hotel stay or cruise on the itinerary, as the dialog lists it. */
export interface RateRow {
  key: string
  kind: RateRequestKind
  /** As the itinerary names it ("Old Cataract (standard)"). */
  label: string
  city: string | null
  rate_table: RateTable | null
  rate_id: string | null
  tier: string | null
  /** A guide row's language, when the itinerary's rate says it: alternatives must speak it. */
  language?: string | null
  details: RateRequestDetails
  /** The supplier asked: the rate's own. */
  target: RateTarget | null
}

/** A supplier that can be asked: a rate record with its address on file. */
export interface RateTarget {
  rate_table: RateTable
  rate_id: string
  supplier_id: string | null
  name: string
  /** The address on file, or null: shown greyed with "Add an email". */
  email: string | null
  /** Transport and guides: a WhatsApp or phone number, for Copy for WhatsApp. */
  phone?: string | null
  /** Where to add a missing email. */
  edit_link: string
  room_type: string | null
  board: string | null
}

/** Alternatives a person may add per row (decision 3: at most 3). */
export const MAX_ALTERNATIVES = 3

// ---------- reference ----------

/** No 0/O, 1/I/L: read aloud or retyped without mistakes. */
const REF_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function makeReference(random: () => number = Math.random): string {
  let s = ''
  for (let i = 0; i < 5; i++) s += REF_ALPHABET[Math.floor(random() * REF_ALPHABET.length)]
  return `RQ-${s}`
}

const REF_RE = /\bRQ-([ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5})\b/i

/** The reference in an email's subject (or text), upper-cased, or null. */
export function referenceIn(text: string | null | undefined): string | null {
  const m = REF_RE.exec(text ?? '')
  return m ? `RQ-${m[1].toUpperCase()}` : null
}

// ---------- deadlines (decision 6) ----------

const HOUR = 3600_000

/**
 * When an unanswered request becomes No reply: 24 hours after sending, or 4
 * hours when the trip starts within 7 days.
 */
export function replyDueAt(sentAt: Date, tripStart: string | null | undefined): Date {
  let hours = 24
  if (tripStart && /^\d{4}-\d\d-\d\d/.test(tripStart)) {
    const start = Date.parse(`${tripStart.slice(0, 10)}T00:00:00Z`)
    if (!Number.isNaN(start) && start - sentAt.getTime() <= 7 * 24 * HOUR) hours = 4
  }
  return new Date(sentAt.getTime() + hours * HOUR)
}

/** The status as the person should see it: a Sent request past its time reads No reply. */
export function shownStatus(r: { status: string; reply_due_at: string | null }, now: Date): RateRequestStatus {
  const s = r.status as RateRequestStatus
  if (s === 'sent' && r.reply_due_at && Date.parse(r.reply_due_at) <= now.getTime()) return 'no_reply'
  return s
}

export const STATUS_LABEL: Record<RateRequestStatus, string> = {
  sent: msg('Sent'),
  answered: msg('Answered'),
  no_reply: msg('No reply'),
  declined: msg('Declined'),
  cancelled: msg('Cancelled'),
}

// ---------- the email ----------

export interface EmailTemplate {
  subject: string
  body: string
  /** 'company' = the company's own template; 'default' = Autoura's wording. */
  source: 'company' | 'default'
  name?: string
}

const SIGN_OFF = `Kind regards,
{{agent_name}}
{{company_name}}
{{company_phone}}`

/** Autoura's wording when the company has no Rate Request template of its own. */
export const DEFAULT_TEMPLATES: Record<RateRequestKind, EmailTemplate> = {
  hotel: {
    source: 'default',
    subject: 'Availability and rate request — {{check_in}} to {{check_out}}',
    body: `Dear {{supplier_name}} reservations team,

We'd like to check availability and your best rate for:

Check-in: {{check_in}}
Check-out: {{check_out}}
Guests: {{num_guests}}
Rooms: {{room_details}}
Meal plan: {{meal_plan}}

Please include your cancellation policy and how long you can hold the rooms.

${SIGN_OFF}`,
  },
  cruise: {
    source: 'default',
    subject: 'Cabin availability and rate request — sailing {{check_in}}',
    body: `Dear {{supplier_name}} reservations team,

We'd like to check cabin availability and your best rate for:

Embarkation: {{check_in}}
Disembarkation: {{check_out}}
Nights: {{nights}}
Guests: {{num_guests}}
Cabins: {{room_details}}

Please include what the rate covers (meals, sightseeing), your cancellation policy and how long you can hold the cabins.

${SIGN_OFF}`,
  },
  transport: {
    source: 'default',
    subject: 'Transport availability and rate request — {{check_in}}',
    body: `Dear {{supplier_name}},

We'd like to check availability and your best rate for the following, for {{num_guests}} guests:

{{service_list}}

Vehicle: {{requirements}}

Please confirm the vehicle you would use and your price for each line.

${SIGN_OFF}`,
  },
  guide: {
    source: 'default',
    subject: 'Guide availability and rate request — {{check_in}}',
    body: `Dear {{supplier_name}},

Are you available on the days below, for a group of {{num_guests}}?

{{service_list}}

Language: {{requirements}}

Please let us know your availability and your rate for each day.

${SIGN_OFF}`,
  },
}

/** The template subcategory a company's own wording is stored under, per kind. */
export const TEMPLATE_SUBCATEGORY: Record<RateRequestKind, string> = {
  hotel: 'rate_request',
  cruise: 'cruise_rate_request',
  transport: 'transport_rate_request',
  guide: 'guide_rate_request',
}

/** Which requests a task asks: its category's kinds (lib/tasks/itinerary-tasks). */
export function kindsForTask(serviceType: string | null | undefined): RateRequestKind[] {
  if (serviceType === 'accommodation') return ['hotel', 'cruise']
  if (serviceType === 'transportation') return ['transport']
  if (serviceType === 'guide') return ['guide']
  return []
}

/** The lines or days, one per line: "• Sat 14 Mar 2027, Luxor: Airport to hotel". */
export function serviceList(items: readonly ServiceAsk[] | undefined): string {
  return (items ?? []).map(i => {
    const when = [shortDate(i.date), i.city].filter(Boolean).join(', ')
    return `• ${when ? `${when}: ` : ''}${i.what}`
  }).join('\n')
}
const shortDate = (iso: string | null) => longDate(iso)

export interface Sender {
  agent_name: string
  company_name: string
  company_phone: string
}

/** A date as the supplier reads it: "Sat 14 Mar 2027". */
export function longDate(iso: string | null | undefined): string {
  if (!iso || !/^\d{4}-\d\d-\d\d/.test(iso)) return ''
  // By hand, not toLocaleDateString: the same text on the server, in every browser and in tests.
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return ''
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Fill {{placeholders}}; an unknown or empty one becomes empty rather than reaching the supplier as braces. */
export function fillPlaceholders(text: string, values: Record<string, string>): string {
  const PH = /\{\{\s*([a-z0-9_]+)\s*\}\}/gi
  const out: string[] = []
  for (const line of text.split('\n')) {
    const names = [...line.matchAll(PH)].map(m => m[1].toLowerCase())
    const filled = line.replace(PH, (_all, name: string) => values[name.toLowerCase()] ?? '')
    // A line whose every value is missing, left as "Label:" or blank, is
    // dropped rather than sent half-filled ("Meal plan:" with nothing after).
    if (names.length && names.every(n => !values[n]) && /^\s*([^:]{0,40}:)?\s*$/.test(filled)) continue
    out.push(filled)
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

export function emailValues(supplierName: string, d: RateRequestDetails, sender: Sender): Record<string, string> {
  return {
    supplier_name: supplierName,
    check_in: longDate(d.check_in),
    check_out: longDate(d.check_out),
    nights: d.nights ? String(d.nights) : '',
    num_guests: d.guests ? String(d.guests) : '',
    room_details: d.room_details.trim(),
    requirements: d.room_details.trim(),
    meal_plan: d.meal_plan.trim(),
    service_list: serviceList(d.services),
    agent_name: sender.agent_name,
    company_name: sender.company_name,
    company_phone: sender.company_phone,
  }
}

/** The email as it goes out: the template filled, the reference at the end of the subject. */
export function buildEmail(template: EmailTemplate, supplierName: string, d: RateRequestDetails, sender: Sender, reference: string): { subject: string; body: string } {
  const values = emailValues(supplierName, d, sender)
  const subject = fillPlaceholders(template.subject, values).replace(/\s+/g, ' ').trim()
  return {
    subject: `${subject || 'Availability and rate request'} [${reference}]`,
    body: fillPlaceholders(template.body, values),
  }
}

/** The text to send on WhatsApp: the email's words, with the reference so the answer can be tied back. */
export function buildWhatsApp(template: EmailTemplate, supplierName: string, d: RateRequestDetails, sender: Sender, reference: string): string {
  return `${fillPlaceholders(template.body, emailValues(supplierName, d, sender))}\n\nRef: ${reference}`
}

/** A phone number as wa.me wants it (digits only), or null when it is too short to be one. */
export function waNumber(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/^\s*00/, '').replace(/\D/g, '')
  return digits.length >= 8 ? digits : null
}

/** What stops a request being sent, or null. */
export function detailsProblem(d: RateRequestDetails): string | null {
  if (d.services) {
    if (!d.services.length) return msg('There is nothing to ask about.')
    if (d.services.some(x => !x.date)) return msg('A line has no date.')
    if (!d.guests || d.guests < 1) return msg('Say how many guests.')
    return null
  }
  if (!d.check_in) return msg('The arrival date is missing.')
  if (!d.check_out) return msg('The departure date is missing.')
  if (d.check_out <= d.check_in) return msg('The departure date must be after the arrival date.')
  if (!d.guests || d.guests < 1) return msg('Say how many guests.')
  if (!d.room_details.trim()) return msg('Say which rooms or cabins.')
  return null
}

/** Clean what the dialog sent: only known fields, trimmed and bounded. */
export function cleanDetails(raw: unknown, fallback: RateRequestDetails): RateRequestDetails {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const date = (v: unknown, f: string | null) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : f)
  const text = (v: unknown, f: string) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 200) : f)
  const guests = Number(o.guests)
  const check_in = date(o.check_in, fallback.check_in)
  const check_out = date(o.check_out, fallback.check_out)
  const cleanGuests = Number.isInteger(guests) && guests > 0 && guests <= 500 ? guests : fallback.guests
  // Transport and guides: the lines and dates come from the itinerary only.
  if (fallback.services) {
    return { ...fallback, guests: cleanGuests, room_details: text(o.room_details, fallback.room_details) }
  }
  return {
    check_in,
    check_out,
    nights: nightsBetween(check_in, check_out) ?? fallback.nights,
    guests: cleanGuests,
    room_details: text(o.room_details, fallback.room_details),
    meal_plan: text(o.meal_plan, fallback.meal_plan),
  }
}

export function nightsBetween(a: string | null, b: string | null): number | null {
  if (!a || !b) return null
  const n = Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / (24 * HOUR))
  return Number.isFinite(n) && n > 0 ? n : null
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// ---------- replies ----------

export interface OpenRequest {
  id: string
  reference: string
  recipient_email: string | null
  status: string
}

export interface IncomingEmail {
  subject: string | null
  fromEmail: string | null
}

/**
 * The request an incoming email answers: by the reference in its subject; or,
 * with no reference, by the sender's address when exactly ONE request to that
 * address is waiting (two open requests to one hotel can't be told apart).
 */
export function matchReply(email: IncomingEmail, requests: readonly OpenRequest[]): { id: string; by: 'reference' | 'sender' } | null {
  const ref = referenceIn(email.subject)
  if (ref) {
    const hit = requests.find(r => r.reference.toUpperCase() === ref)
    return hit ? { id: hit.id, by: 'reference' } : null
  }
  const from = (email.fromEmail ?? '').trim().toLowerCase()
  if (!from) return null
  const waiting = requests.filter(r =>
    (r.status === 'sent' || r.status === 'no_reply') && (r.recipient_email ?? '').trim().toLowerCase() === from)
  return waiting.length === 1 ? { id: waiting[0].id, by: 'sender' } : null
}

/** The address inside "Name <a@b.com>", lower-cased. */
export function bareAddress(v: string | null | undefined): string {
  const s = (v ?? '').trim()
  const m = /<([^>]+)>/.exec(s)
  return (m ? m[1] : s).trim().toLowerCase()
}

// ---------- the itinerary's stays ----------

/** A hotel or cruise service line of the itinerary, with its day. */
export interface StayLine {
  day_number: number
  date: string | null
  city: string | null
  service_name: string
  rate_table: string | null
  rate_id: string | null
  supplier_id: string | null
  quantity: number | null
}

export interface Stay {
  key: string
  kind: RateRequestKind
  label: string
  city: string | null
  rate_table: 'accommodation_rates' | 'nile_cruises' | null
  rate_id: string | null
  supplier_id: string | null
  first_date: string | null
  last_date: string | null
  nights: number
}

/** A line is a cruise when it is priced from the cruise rates, or says so. */
export function stayKind(l: Pick<StayLine, 'rate_table' | 'service_name'>): RateRequestKind {
  if (l.rate_table === 'nile_cruises') return 'cruise'
  if (l.rate_table === 'accommodation_rates') return 'hotel'
  return /\bcruise\b|\bdahabiy?a\b/i.test(l.service_name) ? 'cruise' : 'hotel'
}

/**
 * One stay per run of consecutive nights in the same place (same rate, or the
 * same name when unpriced). The key is the stay's identity on this itinerary.
 */
export function groupStays(lines: readonly StayLine[]): Stay[] {
  const sorted = [...lines].sort((a, b) => a.day_number - b.day_number)
  const same = (a: StayLine, b: StayLine) =>
    (a.rate_id && b.rate_id ? a.rate_id === b.rate_id : a.service_name === b.service_name)
  const runs: { first: StayLine; last: StayLine; days: number }[] = []
  for (const l of sorted) {
    const run = runs[runs.length - 1]
    if (run && same(run.last, l) && l.day_number === run.last.day_number + 1) { run.last = l; run.days++ }
    else if (!(run && same(run.last, l) && l.day_number === run.last.day_number)) runs.push({ first: l, last: l, days: 1 })
  }
  return runs.map(({ first, last, days }) => {
    const kind = stayKind(first)
    const table = first.rate_table === 'accommodation_rates' || first.rate_table === 'nile_cruises' ? first.rate_table : null
    return {
      key: `${kind}:${first.rate_id ?? first.service_name}:${first.date ?? `day${first.day_number}`}`,
      kind,
      label: first.service_name,
      city: first.city,
      rate_table: table,
      rate_id: table ? first.rate_id : null,
      supplier_id: first.supplier_id,
      first_date: first.date,
      last_date: last.date,
      nights: days,
    }
  })
}

/** "Old Cataract (deluxe | hb)" → room type "deluxe" and board "hb". */
export function nameParts(label: string): { room_type: string | null; board: string | null } {
  const m = /\(([^)]*)\)\s*$/.exec(label)
  if (!m) return { room_type: null, board: null }
  const parts = m[1].split(/[|,]/).map(s => s.trim()).filter(Boolean)
  const room = parts.find(p => !/^\d+N$/i.test(p) && !BOARD[p.toLowerCase()]) ?? null
  const board = parts.find(p => BOARD[p.toLowerCase()]) ?? null
  return { room_type: room, board }
}

const BOARD: Record<string, string> = {
  ro: 'Room only', bb: 'Bed and breakfast', hb: 'Half board', fb: 'Full board', ai: 'All inclusive',
  'room only': 'Room only', 'bed and breakfast': 'Bed and breakfast', 'half board': 'Half board',
  'full board': 'Full board', 'all inclusive': 'All inclusive',
}

/** A board code or phrase in words, or the text as given. */
export function mealPlanWords(board: string | null | undefined): string {
  const b = (board ?? '').trim()
  return b ? BOARD[b.toLowerCase()] ?? b : ''
}

/** Rooms for a party, as a first suggestion the person edits: doubles, and a single for an odd one. */
export function suggestRooms(guests: number | null, kind: RateRequestKind, roomType: string | null): string {
  const g = guests && guests > 0 ? guests : 2
  const doubles = Math.floor(g / 2)
  const singles = g % 2
  const unit = kind === 'cruise' ? 'cabin' : 'room'
  const type = roomType ? ` ${roomType}` : ''
  const parts: string[] = []
  if (doubles) parts.push(`${doubles}${type} double ${unit}${doubles === 1 ? '' : 's'}`)
  if (singles) parts.push(`${singles}${type} single ${unit}`)
  return parts.join(' + ')
}

/** The stay's request details, before the person edits them. */
export function stayDetails(stay: Stay, guests: number | null, rate: { room_type: string | null; board: string | null; nights?: number | null }): RateRequestDetails {
  const check_in = stay.first_date
  // A cruise is as long as its rate says; a hotel to the morning after the last night.
  const nights = stay.kind === 'cruise' && rate.nights ? rate.nights : stay.nights
  const check_out = check_in ? addDays(check_in, nights) : null
  return {
    check_in,
    check_out,
    nights,
    guests,
    room_details: suggestRooms(guests, stay.kind, rate.room_type),
    meal_plan: mealPlanWords(rate.board),
  }
}

// ---------- transport and guides ----------

/** A transport or guide service line of the itinerary, with its day. */
export interface ServiceLine {
  kind: 'transport' | 'guide'
  day_number: number
  date: string | null
  city: string | null
  service_name: string
  supplier_id: string | null
  supplier_name: string | null
  rate_table: string | null
  rate_id: string | null
}

export interface ServiceGroup {
  key: string
  kind: 'transport' | 'guide'
  /** The supplier's name as the itinerary has it, or what the lines are when none is chosen. */
  label: string
  supplier_id: string | null
  city: string | null
  lines: ServiceLine[]
}

/**
 * One request per supplier per trip (decision 1): the lines grouped by their
 * supplier, in day order. Lines with no supplier chosen make one group per
 * kind, which can't be sent until a supplier is chosen on the trip.
 */
export function groupServices(lines: readonly ServiceLine[]): ServiceGroup[] {
  const groups = new Map<string, ServiceGroup>()
  for (const l of [...lines].sort((a, b) => a.day_number - b.day_number)) {
    const who = l.supplier_id ? l.supplier_id : l.supplier_name?.trim() ? `name:${l.supplier_name.trim().toLowerCase()}` : 'none'
    const key = `${l.kind}:${who}`
    const g = groups.get(key)
    if (g) { g.lines.push(l); continue }
    groups.set(key, {
      key, kind: l.kind, supplier_id: l.supplier_id, city: l.city, lines: [l],
      label: l.supplier_name?.trim() || (who === 'none' ? (l.kind === 'transport' ? 'Transport: no supplier chosen' : 'Guide: no supplier chosen') : l.service_name),
    })
  }
  return [...groups.values()]
}

/** What a service line is, for the supplier: the name without the app's own notes in brackets. */
export function serviceWhat(name: string): string {
  return name.replace(/\s*\[[^\]]*\]\s*/g, ' ').replace(/\s+/g, ' ').trim()
}

/** A supplier group's request details, before the person edits them. */
export function serviceDetails(g: ServiceGroup, guests: number | null, language: string | null): RateRequestDetails {
  const dates = g.lines.map(l => l.date).filter((d): d is string => !!d).sort()
  return {
    check_in: dates[0] ?? null,
    check_out: dates[dates.length - 1] ?? null,
    nights: null,
    guests,
    room_details: g.kind === 'guide' ? (language ?? '') : guests ? `A vehicle for ${guests} ${guests === 1 ? 'person' : 'people'} with luggage` : '',
    meal_plan: '',
    services: g.lines.map(l => ({ date: l.date, city: l.city, what: serviceWhat(l.service_name) })),
  }
}
