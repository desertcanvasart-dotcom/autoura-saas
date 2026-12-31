'use client'

// What the supplier bill screens say, in the staff member's language, on top
// of the invoice screens' words. A statement that is printed or copied for a
// supplier is not written here (lib/supplier-statement).

import { useMemo } from 'react'
import { useInvoiceWords } from '@/app/invoices/useInvoiceWords'
import { msg } from '@/lib/i18n/core'
import { PAY_TYPE_LABEL, METHOD_LABEL, payTypeOf, termText, type PayTerm } from '@/lib/supplier-payments'
import { dueHint } from '@/lib/supplier-payments-view'

/** Where a supplier's bill stands. */
const BILL_STATUSES: Record<string, string> = {
  received: msg('Received'), matched: msg('Matched'), approved: msg('Approved'),
  paid: msg('Paid'), disputed: msg('Disputed'), cancelled: msg('Cancelled'),
}
/** How much of a bill the linked expenses cover. */
const MATCHES: Record<string, string> = {
  unmatched: msg('Unmatched'), partial: msg('Partly matched'), matched: msg('Matched'), discrepancy: msg('Does not match'),
}

export function useSupplierBillWords() {
  const words = useInvoiceWords()
  return useMemo(() => {
    const { t, tn, language, cash } = words
    const say = { t, tn }
    return {
      ...words,
      billStatus: (code: string) => (BILL_STATUSES[code] ? t(BILL_STATUSES[code], undefined, 'bill') : code),
      matchName: (code: string) => (MATCHES[code] ? t(MATCHES[code], undefined, 'bill') : code),
      payType: (type: string | null | undefined) => t(PAY_TYPE_LABEL[payTypeOf(type)]),
      /** A supplier's name, or what kind of supplier is still to be chosen. */
      supplierTitle: (s: { name: string; chosen: boolean; type: string }) =>
        s.chosen ? s.name : t('{type}: no supplier chosen', { type: t(PAY_TYPE_LABEL[payTypeOf(s.type)]) }),
      payMethod: (code: string) => t((METHOD_LABEL as Record<string, string>)[code] ?? code),
      term: (term: PayTerm) => (language === 'en' ? termText(term) : termText(term, say, String)),
      hint: (on: string, today: string) => dueHint(on, today, say),
      /** Amounts, a currency at a time: "EGP 1,250 + USD 40". */
      several: (list: Array<{ currency: string; amount: number }>) => list.map(m => cash(m.amount, m.currency)).join(' + ') || t('Nothing'),
    }
  }, [words])
}
