// ============================================
// Comparing a sheet's prices with one saved rate
// ============================================
// The part cruises and hotels share: what each dated price would do to the
// rate, what is ticked, and what is still waiting for the person.

import { ratePeriodCapError, type RateSeason } from '@/lib/rates/rate-seasons'
import { comparePeriod, mergePeriods, periodKey, savedFigure, type AcceptedPeriod, type PeriodComparison } from './merge-periods'
import { ENGLISH, msg, type Words } from '@/lib/i18n/core'
import type { PeriodOffer } from './cruise-sheet'

export const NO_EU_PRICE = msg('These dates have no EU price yet, and a rate needs one. Save the EU prices first.')

export interface PlannedPeriod {
  key: string
  offer: PeriodOffer
  compared: PeriodComparison
}

/** One rate the sheet would change or add. */
export interface PlannedCore {
  key: string
  periods: PlannedPeriod[]
  saved: RateSeason[]
  offered: Set<string>
  /** Nothing on this rate can be saved, and why. */
  blocked: string | null
}

export function planPeriods(key: string, saved: RateSeason[], offers: PeriodOffer[], { t }: Words = ENGLISH): Pick<PlannedCore, 'key' | 'periods' | 'saved' | 'offered'> {
  const offered = new Set(offers.map(periodKey))
  return {
    key, saved, offered,
    periods: offers.map(o => {
      const compared = comparePeriod(saved, o, offered)
      // Without its EU price a period prices no EU traveller at all.
      const noEu = 'ppd_non_eur' in o.rates && !('ppd_eur' in o.rates) && !(Number(compared.exact?.rates.ppd_eur) > 0)
      return { key: `${key}|${periodKey(o)}`, offer: noEu ? { ...o, problems: [...o.problems, t(NO_EU_PRICE)] } : o, compared }
    }),
  }
}

export const otherCurrency = (rate: string, sheet: string, { t }: Words = ENGLISH) =>
  t('This rate is in {rate} and the sheet is in {sheet}. One rate holds one currency.', { rate, sheet })

/** Ticked or not. A price that would change what is saved for only part of
 *  its dates waits for the person; dates already past start unticked. */
export function isAccepted(p: PlannedPeriod, choices: Record<string, boolean>, today: string): boolean {
  if (p.offer.problems.length || p.compared.status === 'same') return false
  if (p.key in choices) return choices[p.key]
  return p.compared.status !== 'overlap' && p.offer.to >= today
}

export const needsChoice = (p: PlannedPeriod, choices: Record<string, boolean>) =>
  p.compared.status === 'overlap' && !p.offer.problems.length && !(p.key in choices)

export function acceptedPeriods(r: PlannedCore, choices: Record<string, boolean>, today: string): AcceptedPeriod[] {
  if (r.blocked) return []
  return r.periods.filter(p => isAccepted(p, choices, today)).map(({ offer }) => ({ from: offer.from, to: offer.to, name: offer.name, rates: offer.rates }))
}

/** Over the number of periods a rate holds, said before saving. */
export function tooManyPeriods(r: PlannedCore, choices: Record<string, boolean>, today: string, words: Words = ENGLISH): string | null {
  const accepted = acceptedPeriods(r, choices, today)
  return accepted.length ? ratePeriodCapError(mergePeriods(r.saved, accepted, r.offered), words) : null
}

export interface Figure {
  label: string
  now: number
  /** What is saved for the same dates; null when nothing is, or it is equal. */
  before: number | null
}

/** A price's figures for the screen. EU and non-EU are one when they agree. */
export function figuresOf({ offer, compared }: PlannedPeriod, { t }: Words = ENGLISH): Figure[] {
  const saved = compared.exact?.rates
  const figure = (label: string, field: string): Figure[] => {
    if (!(field in offer.rates)) return []
    const now = offer.rates[field], before = saved ? savedFigure(saved, field) : null
    return [{ label, now, before: before !== null && Math.abs(before - now) > 0.004 ? before : null }]
  }
  const pair = (label: string, field: string): Figure[] => {
    const eu = figure(label, `${field}_eur`)[0], non = figure(label, `${field}_non_eur`)[0]
    if (eu && non && eu.now === non.now && eu.before === non.before) return [eu]
    return [...(eu ? [{ ...eu, label: `${label}, ${t('EU')}` }] : []), ...(non ? [{ ...non, label: `${label}, ${t('non-EU')}` }] : [])]
  }
  return [...pair(t('Per person'), 'ppd'), ...pair(t('Single extra'), 'single_supplement'), ...pair(t('Triple saving'), 'triple_reduction'), ...figure(t('Guide'), 'guide_rate_eur')]
}
