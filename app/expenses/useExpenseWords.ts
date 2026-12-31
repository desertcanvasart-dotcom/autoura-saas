'use client'

// What the expense screens say, in the staff member's language, on top of the
// invoice screens' words. The CSV file is not written here: it stays in
// English, like the other exports.

import { useMemo } from 'react'
import { useInvoiceWords } from '@/app/invoices/useInvoiceWords'
import { msg } from '@/lib/i18n/core'
import { expenseCategory } from '@/lib/expense-categories'

/** Older rows used other words for some categories; they were left out of the breakdown. */
const LEGACY_CATEGORY: Record<string, string> = { accommodation: 'hotel', meals: 'meal', entrance_fees: 'entrance', tips: 'tipping' }
export const canonicalCategory = (c: string) => LEGACY_CATEGORY[c] ?? c

/** Where an expense stands. */
const STATUSES: Record<string, string> = {
  pending: msg('Pending'), approved: msg('Approved'), paid: msg('Paid'), rejected: msg('Rejected'),
}

/** Who an expense is paid to. */
export const SUPPLIER_TYPES = [
  { value: 'guide', label: msg('Tour Guide') },
  { value: 'driver', label: msg('Driver') },
  { value: 'hotel', label: msg('Hotel') },
  { value: 'restaurant', label: msg('Restaurant') },
  { value: 'transport_company', label: msg('Transport Company') },
  { value: 'airport_staff', label: msg('Airport Staff') },
  { value: 'hotel_staff', label: msg('Hotel Staff') },
  { value: 'ground_handler', label: msg('Ground Handler') },
  { value: 'government', label: msg('Government/Authority') },
  { value: 'other', label: msg('Other') },
]

/** How an expense is paid. A name of a company is the same everywhere. */
export const PAYMENT_METHODS = [
  { value: 'cash', label: msg('Cash') },
  { value: 'bank_transfer', label: msg('Bank Transfer') },
  { value: 'credit_card', label: msg('Credit Card') },
  { value: 'paypal', label: 'PayPal' },
  { value: 'company_card', label: msg('Company Card') },
]
const METHODS: Record<string, string> = { ...Object.fromEntries(PAYMENT_METHODS.map(m => [m.value, m.label])), wise: 'Wise' }

export function useExpenseWords() {
  const words = useInvoiceWords()
  return useMemo(() => {
    const { t, plainDay } = words
    /** A code the lists do not know, as plain words. */
    const plain = (code: string) => {
      const text = code.replace(/_/g, ' ')
      return text.charAt(0).toUpperCase() + text.slice(1)
    }
    return {
      ...words,
      statusName: (code: string) => (STATUSES[code] ? t(STATUSES[code], undefined, 'expense') : plain(code)),
      categoryName: (code: string) => {
        const known = expenseCategory(canonicalCategory(code))
        return known ? t(known.label) : plain(code)
      },
      supplierType: (code: string) => {
        const known = SUPPLIER_TYPES.find(s => s.value === code)
        return known ? t(known.label) : plain(code)
      },
      methodName: (code: string) => (METHODS[code] ? t(METHODS[code]) : plain(code)),
      /** A stored day, or a dash when there is none. */
      dayOf: (value: string | null | undefined) => (value ? plainDay(value) : '—'),
    }
  }, [words])
}
