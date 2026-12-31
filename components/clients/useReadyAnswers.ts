'use client'

// The client forms' ready answers, stored as these English words and shown in
// the staff member's language. Anything the company typed is shown as typed.

import { useMemo } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { ready } from './named'

export const LANGUAGE_NAMES = [
  msg('English'), msg('Spanish'), msg('French'), msg('German'), msg('Italian'), msg('Arabic'), msg('Russian'), msg('Chinese'), msg('Japanese'), msg('Korean'),
]
/** The form's ready answers, stored as these English words. */
export const INTERESTS = [
  msg('History'), msg('Photography'), msg('Adventure'), msg('Food'), msg('Culture'), msg('Shopping'), msg('Nature'), msg('Architecture'),
]
export const DIETS = [
  msg('Vegetarian'), msg('Vegan'), msg('Halal'), msg('Kosher'), msg('Gluten-Free'), msg('Lactose-Free'), msg('Nut Allergy'), msg('None'),
]
export const ACCESS_NEEDS = [
  msg('Wheelchair Access'), msg('Elevator Required'), msg('Ground Floor'), msg('Hearing Assistance'), msg('Visual Assistance'), msg('None'),
]

export function useReadyAnswers() {
  const { t } = useI18n()
  return useMemo(() => ({
    interest: ready(t, INTERESTS, 'interest'),
    diet: ready(t, DIETS),
    accessNeed: ready(t, ACCESS_NEEDS),
    languageName: ready(t, LANGUAGE_NAMES),
  }), [t])
}
