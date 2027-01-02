// ============================================
// A trip plan in the customer's language (server)
// ============================================
// As for quotes (lib/customer-language/translations.ts): each sentence of the
// plan is translated once per company, read and approved by the sender, and
// kept by its text, so an edited day is a new sentence to approve. A plan
// goes out in the customer's language only when every sentence is approved, or when
// the sender says it is already written in that language; never half of it.
//
// The snapshot kept with the sending holds the plan as it was sent, already in
// the language: a later change to a translation never changes it.

import type { SupabaseClient } from '@supabase/supabase-js'
import { normalizeSource } from '@/lib/customer-language/source-hash'
import { allApproved, translationItems, translatorFrom } from '@/lib/customer-language/translations'
import { planWords, type PlanLanguage } from '@/lib/customer-language/trip-plan-words'
import type { PlanDay, PlanRow } from './core'
import { makeSnapshot, snapshotOptions, type PlanSnapshot } from './send'

// A description is read paragraph by paragraph, so its breaks are kept.
const dayTexts = (d: PlanDay) => [d.title, d.city, d.overnight, d.travel, ...d.description.split('\n'), ...d.sights]

/** Every sentence of the plan the customer reads, each once. The name is left out when the app made it up. */
export function planSources(s: PlanSnapshot, named: boolean): string[] {
  const all = [
    named ? s.name : '',
    s.hotelLevel && s.hotelLevel !== planWords(s.language).noHotels ? s.hotelLevel : '',
    ...snapshotOptions(s).flatMap(o => [o.label, ...o.days.flatMap(dayTexts)]),
  ]
  return [...new Set(all.map(normalizeSource).filter(Boolean))]
}

type PlanLike = Parameters<typeof makeSnapshot>[0]

/** The plan's days and names with each text replaced. */
function withTexts(plan: PlanLike, tx: (s: string) => string): PlanLike {
  const day = (d: PlanDay): PlanDay => ({
    ...d, title: tx(d.title), city: tx(d.city), overnight: tx(d.overnight), travel: tx(d.travel), description: d.description.split('\n').map(tx).join('\n'), sights: d.sights.map(tx),
  })
  const days = (v: unknown) => (Array.isArray(v) ? (v as PlanDay[]).map(day) : v)
  return {
    ...plan,
    name: tx(plan.name),
    option_label: plan.option_label ? tx(plan.option_label) : plan.option_label,
    days: days(plan.days),
    options: Array.isArray(plan.options)
      ? (plan.options as Array<{ label: string; days: PlanDay[] }>).map(o => ({ ...o, label: tx(o.label ?? ''), days: days(o.days) as PlanDay[] }))
      : plan.options,
  }
}

/** The sentences of a plan as it is now. */
export function sourcesOfPlan(plan: PlanLike, hotelLevel: string | null): string[] {
  return planSources(makeSnapshot(plan, hotelLevel, 'es'), !!plan.name.trim())
}

/** The plan as the customer will get it in this language, or why it cannot go yet. */
export async function planSnapshotIn(db: SupabaseClient, tenantId: string, plan: PlanLike | PlanRow, hotelLevel: string | null, language: PlanLanguage, asWritten: boolean): Promise<{ snapshot: PlanSnapshot } | { error: string }> {
  if (language === 'en' || asWritten) return { snapshot: makeSnapshot(plan, hotelLevel, language) }
  // The stored days cleaned (city codes as names) are what the sentences were read from.
  const clean = makeSnapshot(plan, hotelLevel, language)
  const [first, ...rest] = snapshotOptions(clean)
  const items = await translationItems(db, tenantId, language, planSources(clean, !!plan.name.trim()))
  if (!allApproved(items)) {
    const left = items.filter(i => i.status !== 'approved').length
    return { error: `This plan is set to the customer's language, and ${left} ${left === 1 ? 'sentence is' : 'sentences are'} not approved yet. Approve the translation, or send it in English.` }
  }
  const tx = translatorFrom(items)
  const translated = withTexts({ ...plan, option_label: first.label, days: first.days, options: rest }, tx)
  return { snapshot: makeSnapshot(translated, clean.hotelLevel ? tx(clean.hotelLevel) : null, language) }
}
