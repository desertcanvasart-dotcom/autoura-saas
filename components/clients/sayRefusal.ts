// Why the server said no to something about a client. It answers in English,
// with the name or the count inside.

import type { useI18n } from '@/components/i18n/LanguageProvider'

export function sayRefusal({ t, tn, language }: Pick<ReturnType<typeof useI18n>, 't' | 'tn' | 'language'>, error: string): string {
  if (language === 'en') return error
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
