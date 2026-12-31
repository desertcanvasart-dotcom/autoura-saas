// Why the server refused a change to the team or its departments, in the staff
// member's language. The server answers in English; the ones here carry a name
// or a number, the rest are in the word list as they are.

import type { useI18n } from '@/components/i18n/LanguageProvider'
import { serviceTypeLabel } from '@/lib/service-types'

type I18n = Pick<ReturnType<typeof useI18n>, 't' | 'language'>

/** A service type: a built-in one translated, one the company typed as it is. */
export const serviceTypeName = ({ t }: Pick<I18n, 't'>, type: string) => t(serviceTypeLabel(type))

export function teamRefusal(i18n: I18n, error: string): string {
  const { t, language } = i18n
  if (language === 'en') return error
  const named = /^A department named "([\s\S]*)" already exists$/.exec(error)
  if (named) return t('A department named "{name}" already exists', { name: named[1] })
  const handled = /^"(.+)" is already handled by ([\s\S]+) — one department per service type$/.exec(error)
  if (handled) return t('"{type}" is already handled by {department} — one department per service type', { type: serviceTypeName(i18n, handled[1]), department: handled[2] })
  const long = /^Name must be (\d+) characters or fewer$/.exec(error)
  if (long) return t('Name must be {count} characters or fewer', { count: long[1] })
  const full = /^You have reached your plan's limit for team members \((\d+) of (\d+)\)/.exec(error)
  if (full) return t("Your plan's limit for team members is reached ({current} of {limit}). Everyone here stays; upgrade to add more.", { current: full[1], limit: full[2] })
  return t(error)
}
