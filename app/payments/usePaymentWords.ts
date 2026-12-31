'use client'

// What the payment and receipt screens say, in the staff member's language,
// on top of the invoice screens' words. The customer's own PDF is written in
// their language elsewhere (lib/customer-language).

import { useMemo } from 'react'
import { useInvoiceWords } from '@/app/invoices/useInvoiceWords'
import { msg } from '@/lib/i18n/core'
import { formatNumber } from '@/lib/i18n/format'

/** A payment's stored type. The forms send "final" and "full"; the table keeps "balance" and "full_payment". */
const TYPES: Record<string, string> = {
  deposit: msg('Deposit'), installment: msg('Installment'), balance: msg('Final Payment'), final: msg('Final Payment'),
  full_payment: msg('Full Payment'), full: msg('Full Payment'), refund: msg('Refund'), penalty: msg('Penalty'),
}

/** How it was paid. A name of a company (Stripe, Wise) is the same everywhere. */
const METHODS: Record<string, string> = {
  bank_transfer: msg('Bank Transfer'), credit_card: msg('Credit Card'), cash: msg('Cash'), other: msg('Other'),
  paypal: 'PayPal', wise: 'Wise', airwallex: 'Airwallex', stripe: 'Stripe', tab: 'Tab',
}

/** Where a payment, or a trip's payments together, stand. */
const STATUSES: Record<string, string> = {
  completed: msg('Completed'), pending: msg('Pending'), failed: msg('Failed'), refunded: msg('Refunded'),
  deposit_received: msg('Deposit received'), partially_paid: msg('Part paid'), partially_refunded: msg('Partially refunded'),
  paid: msg('Paid'), not_paid: msg('Unpaid'), unpaid: msg('Unpaid'),
}

/** Where an invoice stands. */
const INVOICE_STATUSES: Record<string, string> = {
  sent: msg('Sent'), viewed: msg('Viewed'), partially_paid: msg('Part paid'), overdue: msg('Overdue'),
  paid: msg('Paid'), draft: msg('Draft'), cancelled: msg('Cancelled'),
}

/** The usual countries in the payment terms; another shows as the company typed it. */
export const COUNTRIES = [msg('Egypt'), msg('Jordan'), msg('Morocco'), msg('Turkey'), msg('Spain'), msg('Japan')]

export function usePaymentWords() {
  const words = useInvoiceWords()
  return useMemo(() => {
    const { t, language, date } = words
    const plain = (code: string) => code.replace(/_/g, ' ')
    const named = (map: Record<string, string>, code: string | null | undefined, context?: string) =>
      !code ? '' : map[code] ? t(map[code], undefined, context) : plain(code)

    /** A day, long ("20 December 2026"). English keeps the order each screen had. */
    const longDay = (value: string, english = 'en-US') => {
      const options = { day: 'numeric', month: 'long', year: 'numeric' } as const
      return language === 'en' ? new Date(value).toLocaleDateString(english, options) : date(value, options)
    }

    return {
      ...words, longDay,
      /** A day, short ("20 Dec 2026"). */
      shortDay: (value: string) => language === 'en'
        ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
        : date(value),
      /** 90.4, or 90,4 in Spanish. */
      share: (n: number) => (language === 'en' ? String(n) : formatNumber(n, language)),
      typeName: (code: string | null | undefined) => named(TYPES, code),
      methodName: (code: string | null | undefined) => named(METHODS, code),
      statusName: (code: string | null | undefined) => named(STATUSES, code, 'payment'),
      invoiceStatusName: (code: string | null | undefined) => named(INVOICE_STATUSES, code, 'invoice'),
      /** The default payment terms (paymentTermsText), as the office reads them. */
      terms: (text: string): string => {
        const m = /^A (\d+(?:\.\d+)?)% deposit is required at the time of booking to secure the reservation\. The remaining balance is to be paid (?:upon arrival in (.+)|before the tour starts)\.$/.exec(text)
        if (language === 'en' || !m) return text
        return m[2]
          ? t('A {percent}% deposit is required at the time of booking to secure the reservation. The remaining balance is to be paid upon arrival in {country}.', { percent: m[1], country: t(m[2]) })
          : t('A {percent}% deposit is required at the time of booking to secure the reservation. The remaining balance is to be paid before the tour starts.', { percent: m[1] })
      },
    }
  }, [words])
}
