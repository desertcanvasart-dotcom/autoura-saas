'use client'

// What the commissions screen says, in the staff member's language, on top of
// the invoice screens' words.

import { useMemo } from 'react'
import { useInvoiceWords } from '@/app/invoices/useInvoiceWords'
import { msg } from '@/lib/i18n/core'
import { formatNumber } from '@/lib/i18n/format'

/** Where a commission stands. */
const STATUSES: Record<string, string> = {
  pending: msg('Pending'), invoiced: msg('Invoiced'), received: msg('Received'),
  paid: msg('Paid'), cancelled: msg('Cancelled'), disputed: msg('Disputed'),
}
export const COMMISSION_STATUSES = Object.keys(STATUSES)

export function useCommissionWords() {
  const words = useInvoiceWords()
  return useMemo(() => {
    const { t, language, plainDay } = words
    return {
      ...words,
      statusName: (code: string) => t(STATUSES[code] ?? STATUSES.pending, undefined, 'commission'),
      /** 12.5%, or 12,5 % in Spanish. */
      rate: (n: number) => (language === 'en' ? `${n}%` : t('{percent}%', { percent: formatNumber(n, language) })),
      /** A stored day, or a dash when there is none. */
      dayOf: (value: string | null | undefined) => (value ? plainDay(value) : '—'),
    }
  }, [words])
}
