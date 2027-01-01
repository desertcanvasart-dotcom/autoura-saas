// ============================================
// Alerts in the reader's language
// ============================================
// An alert is stored as a finished English sentence, written for the whole
// team whatever each person reads. So it is translated where it is SHOWN (the
// bell, the Notifications page) or SENT (phone, email): the sentence is
// matched to its pattern here, names and numbers are kept, and the pattern is
// looked up in the reader's list. Alerts already stored are covered too.
//
// A sentence with no pattern stays as it was written. A new alert therefore
// needs its pattern added below; lib/__tests__/bell-words.test.ts has samples.
//
// Names with a meaning: {day} and {when} are dates and are written the
// reader's way; {rest}, {why}, {next} and {task} are sentences of their own;
// {parts} is a list of PIECES separated by commas, {points} by semicolons.

import { checkText } from '@/lib/trip-check/text'
import { msg, type Words } from '@/lib/i18n/core'
import { TRIP_CHECK_TYPES } from '@/lib/trip-check/rules'

export interface BellReader extends Words {
  /** The reader's language, e.g. 'es-ES'. */
  locale: string
}

/** Whole alerts: a title, or one line of a message. */
const ALERTS: readonly string[] = [
  // WhatsApp, email, website
  msg('New WhatsApp message from supplier {name}'),
  msg('New WhatsApp message from {name}'),
  msg('📎 Attachment'),
  msg('{name} asked to stop WhatsApp messages'),
  msg('They wrote “{words}”. You can write to them on WhatsApp again once they write to you.'),
  msg('New WhatsApp Chat Assigned'),
  msg("You've been assigned a WhatsApp conversation with {name}."),
  msg('WhatsApp to {number} was not delivered'),
  msg('"{text}" — {why}'),
  msg('{name} is waiting on WhatsApp'),
  msg('Answer by {when}. After that, WhatsApp only takes an approved template.'),
  msg('New email from {name}'),
  msg('(no subject)'),
  msg('Gmail disconnected'),
  msg('Google no longer allows Autoura to read {mailbox}. Reconnect it in Settings → Email to keep your inbox in sync.'),
  msg('{name} asks for a person in the website chat'),
  msg('{name} is in the website chat'),
  msg('{name} wrote in the website chat'),
  msg('Open the chat to answer.'),
  msg('New concierge lead from {name}'),
  msg('Concierge lead updated: {name}'),
  msg('Website enquiry from {name}'),
  msg('{name} said yes to an extra'),
  msg('{extras}. Not on {booking} yet.'),
  msg('Copilot answered {name} about group day tours'),
  msg('Sent automatically. Read the conversation in case they asked for anything else.'),
  // A driver or guide on the road
  msg('{name} — {step}'),
  msg('Trip checkpoint'),
  // The company's WhatsApp account
  msg('WhatsApp was disconnected'),
  msg('{number} was disconnected in Settings → WhatsApp. Your chats are kept.'),
  msg('WhatsApp is disconnected'),
  msg('Autoura’s access to your WhatsApp account was removed on Meta’s side. Messages no longer go out or come in. Reconnect in Settings → WhatsApp.'),
  msg('WhatsApp works again'),
  msg('Meta has given your WhatsApp account back. Messages can go out again.'),
  msg('Meta will switch off your WhatsApp account'),
  msg('Meta plans to switch off your WhatsApp account because of its rules. Open WhatsApp Manager from Settings → WhatsApp to see why and what to do.'),
  msg('Meta switched off your WhatsApp account'),
  msg('Messages may not go out or come in. Open WhatsApp Manager from Settings → WhatsApp to see why and what to do.'),
  msg('Meta says your WhatsApp account broke a rule'),
  msg('Meta may limit what you can send if it happens again. Open WhatsApp Manager from Settings → WhatsApp to see why and what to do.'),
  msg('Meta limited your WhatsApp account'),
  msg('For now {points}. Open WhatsApp Manager from Settings → WhatsApp to see why and what to do.'),
  msg('Meta approved your WhatsApp name'),
  msg('Customers can now see {name}.'),
  msg('Meta refused your WhatsApp name'),
  msg('Meta did not accept {name}: {why}. Change it in WhatsApp Manager; the link is in Settings → WhatsApp.'),
  msg('Meta did not accept {name}. Change it in WhatsApp Manager; the link is in Settings → WhatsApp.'),
  msg('Your WhatsApp quality is low'),
  msg('Too many people blocked or reported your messages. Send fewer first messages, and only to people who asked, or Meta will limit your number.'),
  // Tasks, seats, agents
  msg('New task: {task}'),
  msg('Task due tomorrow: {task}'),
  msg('Your task "{task}" is due tomorrow ({day}). Please complete it soon.'),
  msg('Overdue task: {task}'),
  msg('Your task "{task}" is 1 day overdue (was due {day}). Please complete it as soon as possible.'),
  msg('Your task "{task}" is {count} days overdue (was due {day}). Please complete it as soon as possible.'),
  msg('Task completed: {task}'),
  msg('"{task}" was completed by {name}.'),
  msg('"{task}" was completed.'),
  msg('1 open task from {seat}'),
  msg('{count} open tasks from {seat}'),
  msg('You now hold the seat {seat}; its 1 open task is yours.'),
  msg('You now hold the seat {seat}; its {count} open tasks are yours.'),
  msg('Operations tasks for {trip}: {parts}'),
  msg('Operations tasks for itinerary {trip} ({client}, {day} to {until}): {parts}. Please review and begin processing.'),
  msg('{name} handed back: {task}'),
  msg('Activity summaries are on for this workspace'),
  msg('Your admin enabled Activity Summaries. Your in-app activity (focused time and work counts) is visible to admins, managers, and yourself.'),
  msg('Write to {name} about a new trip'),
  msg('Their last trip ended on {day}.'),
  msg('Their enquiry was closed on {day} because it was not the right time for them.'),
  msg('Waiting for our answer since {day}.'),
  msg('They asked for one of your day tours and gave the day and the number of travellers, so it can be priced.'),
  msg('We last wrote on {day} and they have not answered. This is the first follow-up.'),
  msg('We last wrote on {day} and they have not answered. This is the second and last follow-up.'),
  // Trips and suppliers
  msg('You now own {trip}'),
  msg('You have been assigned to operate booking {trip}.'),
  msg('You have been assigned to itinerary {trip}.'),
  msg('Traveller report — {trip}'),
  msg('{booking}: arrival flight added by the traveller'),
  msg('{booking}: arrival flight changed by the traveller'),
  msg('{booking}: arrival flight removed by the traveller'),
  msg('{booking}: departure flight added by the traveller'),
  msg('{booking}: departure flight changed by the traveller'),
  msg('{booking}: departure flight removed by the traveller'),
  msg('{flight} (was {before})'),
  msg('It was {before}'),
  msg('Trip check: 1 thing to do, {count} late'),
  msg('Trip check: {all} things to do, {count} late'),
  msg('Trip check: 1 thing to do'),
  msg('Trip check: {all} things to do'),
  msg('Trip check: {trip}'),
  msg('And 1 more trip'),
  msg('And {count} more trips'),
  msg('And {count} more'),
  msg('Supplier payments: {count} became overdue'),
  msg('Supplier payments: {parts}'),
  msg('{supplier}, {amount}, overdue since {day} ({booking})'),
  msg('{supplier}, {amount}, overdue since {day}'),
  msg('{supplier}, {amount}, due {day} ({booking})'),
  msg('{supplier}, {amount}, due {day}'),
  msg('Tomorrow: send {name} their details'),
  msg('1 service tomorrow — car / guide named. Send it on WhatsApp.'),
  msg('{count} services tomorrow — car / guide named. Send it on WhatsApp.'),
  msg('1 service tomorrow — no car or guide named yet.'),
  msg('{count} services tomorrow — no car or guide named yet.'),
  msg('{supplier} has not answered yet'),
  msg('{service} — {time} left to answer. Send a reminder on WhatsApp.'),
  msg('{supplier}: no reply in time'),
  msg('{service} — Choose who covers it.'),
  msg('{service} — Next to try: {name} (no rate — agree the price).'),
  msg('{service} — Next to try: {name}.'),
  msg('{supplier}: declined'),
  msg('{supplier}: accepted'),
  msg('{supplier}: named {name}'),
  msg('{supplier} is not available on {day}'),
  msg('{name} wants to sign in as your supplier'),
  msg('From {number}. Confirm it is them on the Suppliers page.'),
  msg('Cost not saved: {supplier}'),
  msg('{service} is {state}, but what you owe for it was not updated. Open it and press “Sync from itinerary”.'),
  msg('Rate reply from {supplier}'),
  msg('No reply from {supplier}'),
  msg('Rate request {number} has had no answer. Remind them, or ask another.'),
  // Quotes and trip plans
  msg('{name} opened quote {number}, but a price is missing'),
  msg('{name} tried to accept quote {number}, but a price is missing'),
  msg('{rest} The page hides the total and they cannot accept it. Fix the price in the Quote Builder, save, and send the quote again.'),
  msg('No price for {names}.'),
  msg('{name} opened quote {number}'),
  msg('They came back to look at it again.'),
  msg('They are looking at it for the first time.'),
  msg('{name} accepted quote {number}: booked as {booking}'),
  msg('{name} accepted quote {number}, but it is not booked yet'),
  msg('{name} accepted quote {number}'),
  msg('The booking was made by itself. Check that the hotels and guides are free, then send the supplier requests. {rest}'),
  msg('The booking was made by itself. Check that the hotels and guides are free, then send the supplier requests.'),
  msg('The trip was already booked as {booking}, so no second booking was made.'),
  msg('The trip was already booked, so no second booking was made.'),
  msg('{rest} The customer reads that you are confirming their booking. Open the quote and press Convert to Booking.'),
  msg('The booking could not be made.'),
  msg('Something went wrong while making the booking.'),
  msg('Accepted on the quote page. {rest} Then confirm availability and convert it to a booking.'),
  msg('Their deposit link is showing there.'),
  msg('Add their deposit payment link on the quote (Quote web page card): the page tells them it is coming.'),
  msg('{name} said quote {number} is not for them'),
  msg('What they would change: {words}'),
  msg('They gave no reason. A follow-up message may help.'),
  msg('{name} agreed to the plan'),
  msg('{name} would like changes to the plan'),
  msg('"{trip}" works for them. Price it when ready. They wrote: {words}'),
  msg('"{trip}" works for them. Price it when ready.'),
  // The company's website, webhooks
  msg('Website: new text needed for {tour}'),
  msg("The tour changed, so its approved text ({fields}) is hidden in {code} until a new draft is approved. The page shows the tour's facts meanwhile."),
  msg('Website: {tour} shows new facts'),
  msg('A price, inclusion, departure or term changed and the page now shows it. Its approved text did not need to change.'),
  msg('Website: {tour} needs attention'),
  msg('Website back in step'),
  msg('Price and tour changes are reaching your website again.'),
  msg('Website not updating'),
  msg('Autoura cannot update your website: recent price or tour changes may not show yet. We have been alerted.'),
  msg('Autoura is behind updating your website: recent price or tour changes may not show yet. We have been alerted.'),
  msg('Autoura has stopped updating your website: recent price or tour changes may not show yet. We have been alerted.'),
  msg('Autoura has a sync problem: recent price or tour changes may not show yet. We have been alerted.'),
  msg('A webhook was switched off'),
  msg('Events to {address} stopped: {reason}. Fix the receiver, then turn it back on in Settings › Webhooks — waiting events are sent then.'),
  // Phone alerts that have no line in the bell
  msg('A traveller accepted an extra'),
  msg('“{extra}” — secure it with the supplier, then confirm it on the booking.'),
  msg('A traveller asked for an extra'),
  msg('“{extra}” — price it and reply from the booking.'),
  msg('Change request: add travellers'),
  msg('A booking requests 1 additional traveller.'),
  msg('A booking requests {count} additional travellers.'),
]

/** Only ever a part of one of the above: too short to look for on their own. */
const PIECES: readonly string[] = [
  msg('{count} reopened (itinerary changed)'),
  msg('{count} due this week'),
  msg('{count} overdue'),
  msg('and {count} more'),
  msg('Answer {name}'),
  msg('Quote {name}'),
  msg('Follow up {name}'),
  msg('{rest}, until {day}'),
  msg('you cannot add phone numbers'),
  msg('you cannot write first to a customer (follow-ups and other templates)'),
  msg('you cannot answer customers who write to you'),
  msg('you cannot send service templates (quote ready, booking confirmed)'),
  msg('it looks like a person’s name'),
  msg('it does not match your business'),
  msg('its spelling or format is not allowed'),
  msg('it does not match your brand elsewhere, such as on your website'),
  msg('the client has not messaged you in the last 24 hours, so WhatsApp only allows an approved template. Send it by email, or ask the client to message you first.'),
  msg('the client switched off marketing messages from you in WhatsApp. Ask them to write to you, or use email.'),
  msg('the number is not on WhatsApp.'),
  msg('WhatsApp did not deliver it.'),
]

/** What a driver or guide tapped (app/api/staff/[token]/events). */
const DRIVER_STEPS: ReadonlySet<string> = new Set([
  msg('Departed'), msg('En route'), msg('Arrived'), msg('Picked up'), msg('Dropped off'), msg('Checked in'), msg('Checked out'), msg('Running late'), msg('Completed'),
])

/** Where a supplier's service stands (lib/bookings/service-booking-states). */
const SERVICE_STATES: ReadonlySet<string> = new Set([
  msg('pending'), msg('requested'), msg('accepted'), msg('assigned'), msg('done'), msg('declined'), msg('expired'), msg('cancelled'),
])

/** What an alert says when a name is not known. */
const NO_NAME: ReadonlySet<string> = new Set([
  msg('A customer'), msg('The customer'), msg('a visitor'), msg('A supplier'), msg('a supplier'), msg('Supplier'),
  msg('A booking'), msg('the booking'), msg('a trip'), msg('trip'), msg('a seat'), msg('a task'), msg('Untitled task'),
  msg('Team member'), msg('The service'), msg('your mailbox'), msg('your display name'),
])

/** `says`: the phrase to look up, when the sentence alone is too short to translate. */
interface Pattern { text: string; says?: string; names: string[]; find: RegExp; weight: number; plural?: { one: string; other: string } }

function pattern(text: string, plural?: Pattern['plural']): Pattern {
  const names: string[] = []
  const find = text.split(/(\{\w+\})/).map(part => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1]
    if (!name) return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    names.push(name)
    return name === 'count' || name === 'all' ? '(\\d+|Some)' : '(.+?)'
  }).join('')
  return { text, names, find: new RegExp(`^${find}$`), weight: text.replace(/\{\w+\}/g, '').length, plural }
}
/** The one that says most first: "… accepted quote X: booked as Y" before "… accepted quote X". */
const mostFirst = (list: Pattern[]) => list.sort((a, z) => z.weight - a.weight)

/** The trip check's own sentences, taken from where they are written. */
function checkPatterns(): Pattern[] {
  const found = new Map<string, Pattern>()
  const collect: Words = {
    t: text => { found.set(text, pattern(text)); return text },
    tn: (_count, forms) => {
      for (const form of [forms.one, forms.other]) found.set(form, pattern(form, forms))
      return forms.other
    },
  }
  const cases: Record<string, unknown>[] = [
    {}, { deadline: 'x' }, { deposit: 1 }, { deposit: 1, deadline: 'x' }, { overdue: 1 }, { overdue: 1, deadline: 'x' },
    { entered: 1 }, { missing: ['arrival'] }, { missing: ['departure'] }, { count: 2 },
  ]
  for (const type of TRIP_CHECK_TYPES) for (const detail of cases) checkText(type, detail, collect)
  return [...found.values()]
}

let ready: { alerts: Pattern[]; parts: Pattern[] } | null = null
function patterns() {
  if (!ready) {
    const alerts = ALERTS.map(text => pattern(text))
    ready = { alerts: mostFirst([...alerts]), parts: mostFirst([...alerts, ...PIECES.map(text => pattern(text)), { ...pattern('{count} new'), says: msg('{count} new tasks') }, ...checkPatterns()]) }
  }
  return ready
}

/** "5 Jan", "5 January 2027" and 2027-01-05 in the reader's words; anything else as it is. */
function dayIn(text: string, locale: string): string {
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(text)
  const word = /[A-Za-z]{3,}/.exec(text)?.[0]
  if (!iso && (!word || !/\d/.test(text))) return text
  const hasYear = /\d{4}/.test(text)
  const date = new Date(iso ? `${text}T12:00:00` : hasYear ? text : `${text} 2024`)
  if (Number.isNaN(date.getTime())) return text
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: !iso && word!.length > 3 ? 'long' : 'short', ...(hasYear ? { year: 'numeric' } : {}) }).format(date)
}

/** "Friday 14:30" */
function whenIn(text: string, locale: string): string {
  const parts = /^([A-Z][a-z]+day),?(?: at)? (\d{2}:\d{2})$/.exec(text)
  const at = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].indexOf(parts?.[1] ?? '')
  if (!parts || at < 0) return text
  // 7 January 2024 was a Sunday.
  const name = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(new Date(2024, 0, 7 + at))
  return `${name}, ${parts[2]}`
}

/** "EUR 1,250" */
function amountIn(text: string, locale: string): string {
  const parts = /^([A-Z]{3}) ([\d,]+)$/.exec(text)
  return parts ? `${new Intl.NumberFormat(locale, { useGrouping: 'always' } as Intl.NumberFormatOptions).format(Number(parts[2].replace(/,/g, '')))} ${parts[1]}` : text
}

function valueIn(name: string, value: string, reader: BellReader): string {
  switch (name) {
    case 'day': case 'until': return dayIn(value, reader.locale)
    case 'when': return whenIn(value, reader.locale)
    case 'amount': return amountIn(value, reader.locale)
    case 'parts': return value.split(', ').map(part => partIn(part, reader)).join(', ')
    case 'points': return value.split('; ').map(part => partIn(part, reader)).join('; ')
    case 'rest': case 'why': case 'task': return partIn(value, reader)
    // A kind of service or its state is the app's word; a description is the company's.
    case 'service': return NO_NAME.has(value) ? reader.t(value) : reader.t(value, undefined, 'service')
    case 'step': return DRIVER_STEPS.has(value) ? reader.t(value) : value
    case 'state': return SERVICE_STATES.has(value) ? reader.t(value, undefined, 'service') : value
    default: return NO_NAME.has(value) ? reader.t(value) : value
  }
}

function say(text: string, list: readonly Pattern[], reader: BellReader): string | null {
  for (const p of list) {
    const match = p.find.exec(text)
    if (!match) continue
    const vars = Object.fromEntries(p.names.map((name, i) => [name, valueIn(name, match[i + 1], reader)]))
    if (!p.plural) return reader.t(p.says ?? p.text, vars)
    return reader.tn(Number(vars.count) || (p.text === p.plural.one ? 1 : 0), p.plural, vars.count === 'Some' ? { ...vars, count: reader.t('Some') } : vars)
  }
  return null
}

const partIn = (text: string, reader: BellReader): string => say(text, patterns().parts, reader) ?? text

function lineIn(line: string, reader: BellReader): string {
  // A task's list of what is missing: "- No guide assigned (late)".
  if (line.startsWith('- ')) return `- ${partIn(line.slice(2), reader)}`
  const whole = say(line, patterns().alerts, reader)
  if (whole !== null) return whole
  // The morning trip check: "Trip name, number: this; that; and 2 more".
  for (let at = line.indexOf(': '); at > 0; at = line.indexOf(': ', at + 1)) {
    const points = line.slice(at + 2).split('; ')
    if (say(points[0], patterns().parts, reader) !== null) return `${line.slice(0, at)}: ${points.map(p => partIn(p, reader)).join('; ')}`
  }
  return line
}

/** Alerts whose message is usually what somebody wrote: it is never taken for one of ours. */
const WRITTEN: ReadonlySet<string> = new Set([
  'whatsapp_new_message', 'new_email', 'website_chat', 'concierge_lead', 'publish_enquiry', 'traveller_report', 'agent_handback', 'supplier', 'rate_request_reply',
])
const OURS_THERE = ['📎 Attachment', '(no subject)', 'Open the chat to answer.', '{extras}. Not on {booking} yet.',
  'They wrote “{words}”. You can write to them on WhatsApp again once they write to you.',
  'Sent automatically. Read the conversation in case they asked for anything else.'].map(text => pattern(text))

/** An alert's message. Its `type` says whether somebody else wrote it. */
export function bellMessage(text: string | null | undefined, type: string | null | undefined, reader: BellReader): string {
  if (type && WRITTEN.has(type)) return say(text ?? '', OURS_THERE, reader) ?? text ?? ''
  return bellText(text, reader)
}

/** An alert's title in the reader's language; English, and anything with no pattern, as it is. */
export function bellText(text: string | null | undefined, reader: BellReader): string {
  return (text ?? '').split('\n').map(line => lineIn(line, reader)).join('\n')
}
