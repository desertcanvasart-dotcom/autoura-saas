'use client'

// What the client screens say, in the staff member's language: a client's
// stage, type and source, what was logged with them, and the refusals that
// carry a name or a count. The codes and the ready answers are stored in
// English; anything the company typed is shown as typed.

import { useMemo } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { formatCurrency } from '@/lib/currency'
import { clientStageLabel } from '@/lib/client-stage'

type Names = Record<string, string>

export const CLIENT_TYPE_NAMES: Names = {
  individual: msg('Individual'), family: msg('Family'), group: msg('Group'), corporate: msg('Corporate'), agent: msg('Travel Agent'),
}
const PASSPORTS: Names = {
  euro_passport: msg('Euro Passport'), other_passport: msg('Other Passport'), normal: msg('Normal'),
  diplomatic: msg('Diplomatic'), service: msg('Service'), official: msg('Official'), other: msg('Other'),
}
/** How somebody is reached, on the client and on a logged communication. */
const CHANNELS: Names = {
  whatsapp: 'WhatsApp', email: msg('Email'), phone: msg('Phone'), phone_call: msg('Phone Call'), sms: msg('SMS'),
  meeting: msg('Meeting'), video_call: msg('Video Call'), other: msg('Other'),
}
const NOTE_TYPES: Names = {
  general: msg('General Note'), preference: msg('Client Preference'), complaint: msg('Complaint'), compliment: msg('Compliment'),
  dietary: msg('Dietary Restriction'), accessibility: msg('Accessibility Need'), travel_history: msg('Travel History'),
  payment: msg('Payment Note'), special_request: msg('Special Request'), internal: msg('Internal Note'), warning: msg('Warning'),
}
const DIRECTIONS: Names = { inbound: msg('Inbound'), outbound: msg('Outbound') }
const COMMUNICATION_STATUSES: Names = { completed: msg('Completed'), pending: msg('Pending Response'), scheduled: msg('Scheduled') }
const FOLLOWUP_STATUSES: Names = { pending: msg('Pending'), completed: msg('Completed'), cancelled: msg('Cancelled') }
const PRIORITIES: Names = { low: msg('Low'), medium: msg('Medium'), normal: msg('Normal'), high: msg('High'), urgent: msg('Urgent') }
const TRIP_STATUSES: Names = {
  draft: msg('Draft'), sent: msg('Sent'), confirmed: msg('Confirmed'), completed: msg('Completed'), cancelled: msg('Cancelled'),
}

export const LANGUAGE_NAMES = [
  msg('English'), msg('Spanish'), msg('French'), msg('German'), msg('Italian'), msg('Arabic'), msg('Russian'), msg('Chinese'), msg('Japanese'), msg('Korean'),
]
/** The form's ready answers, stored as these English words. */
export const INTERESTS = [
  msg('History'), msg('Photography'), msg('Adventure'), msg('Food'), msg('Culture'), msg('Shopping'), msg('Nature'), msg('Architecture'),
]
export const DIETS = [
  msg('Vegetarian'), msg('Vegan'), msg('Halal'), msg('Kosher'), msg('Gluten-Free'), msg('Lactose-Free'), msg('Nut Allergy'), msg('None'),
]
export const ACCESS_NEEDS = [
  msg('Wheelchair Access'), msg('Elevator Required'), msg('Ground Floor'), msg('Hearing Assistance'), msg('Visual Assistance'), msg('None'),
]

/** What the server puts where a name is missing. */
const NAMELESS = [msg('No name'), msg('Client'), msg('A colleague')]

/** A follow-up's name is saved as "Phone Call - Anna Demo". */
export const FOLLOWUP_TYPES: Names = {
  call: msg('Phone Call'), email: msg('Email'), whatsapp: msg('WhatsApp Message'), meeting: msg('Meeting'), quote: msg('Send Quote'),
  booking_confirmation: msg('Booking Confirmation'), payment_reminder: msg('Payment Reminder'), feedback: msg('Request Feedback'), other: msg('Follow-up'),
}

export function useClientWords() {
  const i18n = useI18n()
  return useMemo(() => {
    const { t, tn, language, date, money } = i18n
    const named = (names: Names, context?: string) => (code: string | null | undefined) =>
      code ? (names[code] ? t(names[code], undefined, context) : code.replace(/_/g, ' ')) : ''
    const ready = (list: readonly string[], context?: string) => (word: string) => (list.includes(word) ? t(word, undefined, context) : word)

    /** A stored calendar day, whatever the reader's time zone. */
    const plainDay = (value: string) => {
      const stored = value.slice(0, 10)
      return language === 'en' ? new Date(`${stored}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC' }) : date(stored)
    }

    const linked = (n: number, what: string): string => {
      switch (what) {
        case 'itinerary(ies)': return tn(n, { one: '{count} itinerary', other: '{count} itineraries' })
        case 'invoice(s)': return tn(n, { one: '{count} invoice', other: '{count} invoices' })
        case 'payment(s)': return tn(n, { one: '{count} payment', other: '{count} payments' })
        case 'commission(s)': return tn(n, { one: '{count} commission', other: '{count} commissions' })
        case 'booking(s)': return tn(n, { one: '{count} booking', other: '{count} bookings' })
        case 'email conversation(s)': return tn(n, { one: '{count} email conversation', other: '{count} email conversations' })
        default: return `${n} ${what}`
      }
    }

    /** Why the server said no. It answers in English, with the name or count inside. */
    const refusal = (error: string): string => {
      if (language === 'en') return error
      const has = /^Cannot delete this client — it has (.+) linked\./.exec(error)
      if (has) {
        const list = has[1].split(', ').map(part => {
          const [, n, what] = /^(\d+) (.+)$/.exec(part) ?? [null, '', part]
          return n ? linked(Number(n), what) : what
        }).join(', ')
        return t('Cannot delete this client: it has {list} linked. Remove or reassign those first so no records are lost.', { list })
      }
      if (/^Could not verify whether this client is safe to delete/.test(error)) return t('Could not check whether this client can be deleted. Nothing was deleted.')
      const email = /^"(.*)" is not an email address$/.exec(error)
      if (email) return t('"{text}" is not an email address', { text: email[1] })
      const day = /^"(.*)" is not a date \(use 2025-03-14 or 14\/03\/2025\)$/.exec(error)
      if (day) return t('"{text}" is not a date (use 2025-03-14 or 14/03/2025)', { text: day[1] })
      const rows = /^At most (\d+) rows at a time\.$/.exec(error)
      if (rows) return t('At most {count} rows at a time.', { count: rows[1] })
      return t(error)
    }

    return {
      ...i18n, plainDay, refusal,
      stage: (status: string | null | undefined) => t(clientStageLabel(status), undefined, 'client'),
      clientType: named(CLIENT_TYPE_NAMES, 'client'),
      passport: named(PASSPORTS, 'passport'),
      channel: named(CHANNELS),
      noteType: named(NOTE_TYPES),
      direction: named(DIRECTIONS),
      communicationStatus: named(COMMUNICATION_STATUSES, 'communication'),
      followupStatus: named(FOLLOWUP_STATUSES, 'followup'),
      priority: named(PRIORITIES, 'priority'),
      tripStatus: named(TRIP_STATUSES, 'trip'),
      interest: ready(INTERESTS, 'interest'),
      diet: ready(DIETS),
      accessNeed: ready(ACCESS_NEEDS),
      person: ready(NAMELESS),
      languageName: ready(LANGUAGE_NAMES),
      /** The saved name of a follow-up; one a person typed stays as typed. */
      followupTitle: (saved: string) => {
        const [, kind, rest] = /^(.+?) - ([\s\S]*)$/.exec(saved) ?? []
        return kind && Object.values(FOLLOWUP_TYPES).includes(kind) ? `${t(kind)} - ${rest}` : saved
      },
      amount: (value: number, currency: string) => (language === 'en' ? formatCurrency(value, currency) : money(value, currency)),
      /** A moment's day, and its day and time. */
      onDay: (value: string) => (language === 'en' ? new Date(value).toLocaleDateString() : date(value)),
      moment: (value: string) => (language === 'en' ? new Date(value).toLocaleString()
        : date(value, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })),
      /** When a website request asks to travel: a day, or a month like "2027-04". */
      asked: (dates: { from?: string; month?: string } | null) => {
        const value = dates?.from ?? dates?.month ?? null
        if (!value || language === 'en') return value
        if (/^\d{4}-\d{2}$/.test(value)) return date(`${value}-01`, { month: 'long', year: 'numeric' })
        return date(value) || value
      },
      bookingCount: (n: number) => tn(n, { one: '{count} booking', other: '{count} bookings' }),
    }
  }, [i18n])
}
