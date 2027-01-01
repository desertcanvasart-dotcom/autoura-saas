'use client'

// What the tour screens say, in the staff member's language. English keeps the
// look it always had.

import { useMemo } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { getCurrencySymbol } from '@/lib/currency'
import { msg, type Words } from '@/lib/i18n/core'
import { formatNumber } from '@/lib/i18n/format'

/** The lists every company starts with (migration 358). A company's own words
 *  are shown as it typed them. */
export const TOUR_STARTING_WORDS = [
  msg('Day Tour'), msg('Multi-Day Tour'), msg('Stopover Tour'),
  msg('Easy'), msg('Moderate'), msg('Challenging'), msg('Demanding'),
  msg('Suitable for all'), msg('Some walking'), msg('Active travellers'), msg('Fit travellers only'),
  msg('Families'), msg('Couples'), msg('Solo Travelers'), msg('Groups'), msg('Seniors'), msg('History Buffs'),
  msg('Adventure Seekers'), msg('Photography'), msg('Relaxation'), msg('First-time Visitors'),
  msg('Repeat Visitors'), msg('Luxury Travelers'), msg('Budget Travelers'),
  msg('Cultural'), msg('Adventure'), msg('Beach & Relaxation'), msg('Religious'), msg('Cruise'), msg('Honeymoon'),
  msg('Essential experience at best value'), msg('Comfortable experience with quality services'),
  msg('Enhanced experience with premium touches'), msg('Premium experience with exclusive perks'),
]

/** Stored keys English screens show as they are, and what they mean. */
const KEY_WORDS: Record<string, string> = {
  private: msg('Private'),
  shared: msg('Shared'),
  option: msg('Option'),
  activity: msg('Activity'),
  entrance: msg('Entrance fee'),
  transportation: msg('Transport'),
  guide: msg('Guide'),
  meal: msg('Meal'),
  accommodation: msg('Accommodation'),
  cruise: msg('Cruise'),
  tips: msg('Tips'),
  supplies: msg('Supplies'),
  other: msg('Other'),
  per_pax: msg('Per person'),
  per_group: msg('Per group'),
  fixed: msg('Fixed amount'),
  per_day: msg('Per day'),
  per_night: msg('Per night'),
  per_room: msg('Per room'),
  standard_van: msg('Standard van'),
  modern_van: msg('Modern van'),
  premium_van: msg('Premium van'),
  luxury_suv: msg('Luxury SUV'),
  '3_star': msg('3 stars'),
  '4_star': msg('4 stars'),
  '4_star_plus': msg('4 stars plus'),
  '5_star': msg('5 stars'),
}

const SEASONS: Record<string, string> = { low: msg('Low Season'), high: msg('High Season'), peak: msg('Peak Season') }

export function useTourWords() {
  const i18n = useI18n()
  return useMemo(() => {
    const { t, tn, language } = i18n
    const english = language === 'en'
    const words: Words = { t, tn }

    /** A stored key. `shown` is how the English screen writes it. */
    const keyWord = (key: string | null | undefined, shown: string = key ?? '') =>
      english || !key ? shown : t(KEY_WORDS[key] ?? shown)

    /** A whole amount. English keeps its symbol in front. */
    const whole = (amount: number, currency: string, grouped = false) =>
      english
        ? `${getCurrencySymbol(currency)}${grouped ? amount.toLocaleString() : amount.toFixed(0)}`
        : formatNumber(amount, language, { style: 'currency', currency, useGrouping: 'always', maximumFractionDigits: 0 })

    const number = (amount: number, decimals: number) =>
      english ? amount.toFixed(decimals) : formatNumber(amount, language, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })

    const season = (key: string) =>
      SEASONS[key] ? t(SEASONS[key]) : `${key.charAt(0).toUpperCase() + key.slice(1)} ${t('Season')}`

    return { ...i18n, english, words, keyWord, whole, number, season }
  }, [i18n])
}
