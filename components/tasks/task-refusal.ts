// Why the server refused something on a task, a rate request or a departure, in
// the staff member's language. The server answers in English; the ones here
// carry a name or a number, the rest are in the word list as they are.

import type { useI18n } from '@/components/i18n/LanguageProvider'

type I18n = Pick<ReturnType<typeof useI18n>, 't' | 'tn' | 'language'>

export function taskRefusal({ t, tn, language }: I18n, error: string): string {
  if (language === 'en') return error
  const m = (pattern: RegExp) => pattern.exec(error)
  let f
  if ((f = m(/^(\d+) bookings? left the itinerary and must be cancelled first/))) {
    return tn(Number(f[1]), {
      one: '{count} booking left the itinerary and must be cancelled first. Open the task and mark it Cancelled.',
      other: '{count} bookings left the itinerary and must be cancelled first. Open the task and mark them Cancelled.',
    })
  }
  if ((f = m(/^No phone number on file for ([\s\S]+)$/))) return t('No phone number on file for {name}', { name: f[1] })
  if ((f = m(/^No email on file for ([\s\S]+): add one first$/))) return t('No email on file for {name}: add one first', { name: f[1] })
  if ((f = m(/^At most (\d+) requests at a time$/))) return t('At most {count} requests at a time', { count: f[1] })
  if ((f = m(/^At most (\d+) alternatives per stay$/))) return t('At most {count} alternatives per stay', { count: f[1] })
  if ((f = m(/^Email not sent: ([\s\S]+)$/))) return t('Email not sent: {why}', { why: f[1] })
  if ((f = m(/^Emailed (\S+), but it could not be recorded: ([\s\S]+)$/))) return t('Emailed {email}, but it could not be recorded: {why}', { email: f[1], why: f[2] })
  if ((f = m(/^It could not be recorded: ([\s\S]+)$/))) return t('It could not be recorded: {why}', { why: f[1] })
  if ((f = m(/^([\s\S]+) is not set to run in Autoura\.$/))) return t('{name} is not set to run in Autoura.', { name: f[1] })
  if ((f = m(/^([\s\S]+) needs the "Read its tasks" and "Work its tasks" permissions to run\.$/))) return t('{name} needs the "Read its tasks" and "Work its tasks" permissions to run.', { name: f[1] })
  if ((f = m(/^([\s\S]+) has used today's (\d+) runs\.$/))) return t("{name} has used today's {count} runs.", { name: f[1], count: f[2] })
  if ((f = m(/^([\s\S]+) is already working on this task\.$/))) return t('{name} is already working on this task.', { name: f[1] })
  if ((f = m(/^Cannot delete departure with (\d+) active booking/))) {
    return tn(Number(f[1]), {
      one: 'This departure has {count} active booking. Cancel it first.',
      other: 'This departure has {count} active bookings. Cancel them first.',
    })
  }
  if ((f = m(/^Min pax \((\d+)\) can't be more than max pax \((\d+)\)$/))) return t("Min pax ({min}) can't be more than max pax ({max})", { min: f[1], max: f[2] })
  return t(error)
}
