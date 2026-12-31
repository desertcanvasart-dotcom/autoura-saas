'use client'

// What the client screens say, in the staff member's language: a client's
// stage and type, amounts and counts. The codes are stored in English.
//
// Each page ships its own copy of what it imports, so the words are split by
// who needs them: useActivityWords (one client), useReadyAnswers (the forms),
// useClientRefusal (why the server said no).

import { useMemo } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { formatCurrency } from '@/lib/currency'
import { clientStageLabel } from '@/lib/client-stage'
import { named, ready, type Names } from './named'

const CLIENT_TYPE_NAMES: Names = {
  individual: msg('Individual'), family: msg('Family'), group: msg('Group'), corporate: msg('Corporate'), agent: msg('Travel Agent'),
}

/** What the server puts where a name is missing. */
const NAMELESS = [msg('No name'), msg('Client'), msg('A colleague')]

export function useClientWords() {
  const i18n = useI18n()
  return useMemo(() => {
    const { t, tn, language, money } = i18n
    return {
      ...i18n,
      stage: (status: string | null | undefined) => t(clientStageLabel(status), undefined, 'client'),
      clientType: named(t, CLIENT_TYPE_NAMES, 'client'),
      person: ready(t, NAMELESS),
      amount: (value: number, currency: string) => (language === 'en' ? formatCurrency(value, currency) : money(value, currency)),
      bookingCount: (n: number) => tn(n, { one: '{count} booking', other: '{count} bookings' }),
    }
  }, [i18n])
}
