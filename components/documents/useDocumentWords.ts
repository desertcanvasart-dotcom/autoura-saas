'use client'

// What the supplier document screens say about a trip's documents, in the
// staff member's language. The documents themselves stay in English.

import { useMemo } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { formatMoney, type Money, type RefreshedDrafts } from '@/lib/documents/refresh-drafts'
import type { CoverageWarning } from '@/lib/documents/plan-supplier-documents'

export function useDocumentWords() {
  const i18n = useI18n()
  return useMemo(() => {
    const { t, tn, language, money } = i18n
    const sum = (m: Money) => (language === 'en' ? formatMoney(m) : money(m.total, m.currency))

    /** "SO-2026-0034 was updated to match the trip." */
    const refreshed = ({ updated, numbers }: RefreshedDrafts) => (numbers.length
      ? tn(updated, { one: '{names} was updated to match the trip.', other: '{names} were updated to match the trip.' }, { names: numbers.join(', ') })
      : tn(updated, { one: '{count} draft was updated to match the trip.', other: '{count} drafts were updated to match the trip.' }))

    /** A night or day with nothing booked. */
    const gap = (w: CoverageWarning): string => {
      if (w.kind === 'trip_without_transport') return t('This trip has sightseeing but no transport line, so there is no transport voucher.')
      const n = w.dayNumber
      if (n === undefined) return w.message
      if (w.kind === 'night_without_hotel') {
        return w.place
          ? t('Night {n} ({place}) has no hotel or cruise line, so no voucher books it.', { n, place: w.place })
          : t('Night {n} has no hotel or cruise line, so no voucher books it.', { n })
      }
      if (w.kind === 'day_without_transport') {
        return w.place
          ? t('Day {n} ({place}) has sightseeing but no transport line.', { n, place: w.place })
          : t('Day {n} has sightseeing but no transport line.', { n })
      }
      return w.message
    }

    return { ...i18n, sum, refreshed, gap }
  }, [i18n])
}
