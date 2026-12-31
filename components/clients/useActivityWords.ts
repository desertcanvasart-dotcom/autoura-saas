'use client'

// What one client's page says about them and about what was logged with them:
// communications, notes, follow-ups, trips and the days they fell on.

import { useMemo } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { named, type Names } from './named'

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

/** A follow-up's name is saved as "Phone Call - Anna Demo". */
export const FOLLOWUP_TYPES: Names = {
  call: msg('Phone Call'), email: msg('Email'), whatsapp: msg('WhatsApp Message'), meeting: msg('Meeting'), quote: msg('Send Quote'),
  booking_confirmation: msg('Booking Confirmation'), payment_reminder: msg('Payment Reminder'), feedback: msg('Request Feedback'), other: msg('Follow-up'),
}

export function useActivityWords() {
  const i18n = useI18n()
  return useMemo(() => {
    const { t, language, date } = i18n
    /** A stored calendar day, whatever the reader's time zone. */
    const plainDay = (value: string) => {
      const stored = value.slice(0, 10)
      return language === 'en' ? new Date(`${stored}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC' }) : date(stored)
    }

    return {
      plainDay,
      passport: named(t, PASSPORTS, 'passport'),
      channel: named(t, CHANNELS),
      noteType: named(t, NOTE_TYPES),
      direction: named(t, DIRECTIONS),
      communicationStatus: named(t, COMMUNICATION_STATUSES, 'communication'),
      followupStatus: named(t, FOLLOWUP_STATUSES, 'followup'),
      priority: named(t, PRIORITIES, 'priority'),
      tripStatus: named(t, TRIP_STATUSES, 'trip'),
      /** The saved name of a follow-up; one a person typed stays as typed. */
      followupTitle: (saved: string) => {
        const [, kind, rest] = /^(.+?) - ([\s\S]*)$/.exec(saved) ?? []
        return kind && Object.values(FOLLOWUP_TYPES).includes(kind) ? `${t(kind)} - ${rest}` : saved
      },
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
    }
  }, [i18n])
}
