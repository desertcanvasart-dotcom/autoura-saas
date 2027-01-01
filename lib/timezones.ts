// The timezones offered in Settings: a person's own (Settings → Profile) and
// the company's (Settings → Organization, which server-side dates follow).
// Every market the app supports a currency for has its zone here — nine were
// listed, so a Moroccan, Jordanian or Kenyan company's "today", overdue and
// departure dates ran on the wrong clock.
import { msg } from '@/lib/i18n/core'

// The labels are shown through t(): a city has its own name in each language.
export const TIMEZONES = [
  { value: 'Africa/Cairo', label: msg('Cairo (EET, UTC+2)') },
  { value: 'Africa/Casablanca', label: msg('Casablanca (UTC+1)') },
  { value: 'Africa/Tunis', label: msg('Tunis (CET, UTC+1)') },
  { value: 'Africa/Nairobi', label: msg('Nairobi (EAT, UTC+3)') },
  { value: 'Africa/Dar_es_Salaam', label: msg('Dar es Salaam (EAT, UTC+3)') },
  { value: 'Africa/Johannesburg', label: msg('Johannesburg (SAST, UTC+2)') },
  { value: 'Asia/Amman', label: msg('Amman (UTC+3)') },
  { value: 'Asia/Riyadh', label: msg('Riyadh (AST, UTC+3)') },
  { value: 'Asia/Dubai', label: msg('Dubai (GST, UTC+4)') },
  { value: 'Europe/Istanbul', label: msg('Istanbul (TRT, UTC+3)') },
  { value: 'Europe/Athens', label: msg('Athens (EET/EEST)') },
  { value: 'Europe/London', label: msg('London (GMT/BST)') },
  { value: 'Europe/Paris', label: msg('Paris (CET/CEST)') },
  { value: 'Europe/Berlin', label: msg('Berlin (CET/CEST)') },
  { value: 'Europe/Madrid', label: msg('Madrid (CET/CEST)') },
  { value: 'Europe/Rome', label: msg('Rome (CET/CEST)') },
  { value: 'America/New_York', label: msg('New York (EST/EDT)') },
  { value: 'America/Chicago', label: msg('Chicago (CST/CDT)') },
  { value: 'America/Los_Angeles', label: msg('Los Angeles (PST/PDT)') },
  { value: 'America/Toronto', label: msg('Toronto (EST/EDT)') },
  { value: 'Asia/Kolkata', label: msg('India (IST, UTC+5:30)') },
  { value: 'Asia/Singapore', label: msg('Singapore (SGT, UTC+8)') },
  { value: 'Asia/Tokyo', label: msg('Tokyo (JST)') },
  { value: 'Australia/Sydney', label: msg('Sydney (AEST/AEDT)') },
  { value: 'UTC', label: 'UTC' },
]
