// ============================================
// What a new quote starts with
// ============================================
// The company sets its own tier, markup and quote currency (Settings ›
// Pricing defaults and Currencies). They used to be read once, for an empty
// grid only: New Quote, a website request, a client's "New booking" and the
// B2B/B2C switch all went back to the built-in 25%, so a company at 30% sold
// at 25% without noticing (2026-12-07).
//
// Every fresh start goes through here. A saved trip and a quote being worked
// on keep their own markup.

import { cleanChildRules, type ChildRules } from '@/lib/pricing/child-price'
import { cleanMarkupByType, type MarkupByType } from '@/lib/pricing/markup'
import type { ClientType, GridConfig } from '../types'

/** The markup when nobody has set one: the company (B2C) or the partner (B2B). */
export const DEFAULT_MARGINS: Record<ClientType, number> = {
  b2b: 10,
  b2c: 25,
}

/** The company's own starting values; null where it has not set one. */
export interface CompanyDefaults {
  tier: string | null
  marginPercent: number | null
  /** Types of service with a markup of their own. */
  markupByType: MarkupByType | null
  currency: string | null
  /** What children pay; null = the usual rules. */
  childRules: ChildRules | null
}

/** /api/settings/pricing, as starting values. A markup of 0 is a real markup. */
export function readCompanyDefaults(data: Record<string, unknown>): CompanyDefaults {
  const raw = data.default_margin_percent
  const margin = raw === null || raw === undefined || raw === '' ? NaN : Number(raw)
  return {
    tier: (data.default_tier as string | null) || null,
    marginPercent: Number.isFinite(margin) ? margin : null,
    markupByType: cleanMarkupByType(data.markup_by_type),
    currency: (data.default_quote_currency as string | null) || null,
    childRules: cleanChildRules(data.child_rules),
  }
}

/** The company's markup is for its own clients; B2B starts at 10% until a partner is picked. */
export function startingMargin(clientType: ClientType, company: CompanyDefaults | null): number {
  if (clientType === 'b2b') return DEFAULT_MARGINS.b2b
  return company?.marginPercent ?? DEFAULT_MARGINS.b2c
}

/** The company's types go with the company's markup, never with the B2B one. */
export function startingMarkupByType(clientType: ClientType, company: CompanyDefaults | null): MarkupByType | null {
  return clientType === 'b2b' ? null : company?.markupByType ?? null
}

/** A fresh quote: the built-in values, the company's over them, then what the caller knows. */
export function freshConfig(
  builtIn: GridConfig,
  company: CompanyDefaults | null,
  known: Partial<GridConfig> = {},
): GridConfig {
  return {
    ...builtIn,
    tier: company?.tier ?? builtIn.tier,
    currency: company?.currency ?? builtIn.currency,
    marginPercent: startingMargin(known.clientType ?? builtIn.clientType, company),
    markupByType: startingMarkupByType(known.clientType ?? builtIn.clientType, company),
    childRules: company?.childRules ?? null,
    ...known,
  }
}

/**
 * The company's values arrived after the quote was started: they replace the
 * built-in ones still in place, never something the user has changed since,
 * and never a saved trip's.
 */
export function applyLateDefaults(config: GridConfig, builtIn: GridConfig, company: CompanyDefaults): GridConfig {
  if (config.itineraryId) return config
  const untouchedMargin = config.clientType === 'b2c' && config.marginPercent === DEFAULT_MARGINS.b2c && !config.markupByType
  return {
    ...config,
    tier: config.tier === builtIn.tier ? company.tier ?? config.tier : config.tier,
    currency: config.currency === builtIn.currency ? company.currency ?? config.currency : config.currency,
    marginPercent: untouchedMargin ? startingMargin('b2c', company) : config.marginPercent,
    markupByType: untouchedMargin ? startingMarkupByType('b2c', company) : config.markupByType,
  }
}

/**
 * A quote or saved trip with no child rules of its own takes the company's, as
 * the save does, so the price on screen is the price saved. A trip already
 * priced with children keeps the rules saved with it.
 */
export function withCompanyChildRules(config: GridConfig, company: CompanyDefaults | null): GridConfig {
  return config.childRules || !company?.childRules ? config : { ...config, childRules: company.childRules }
}

/** Nothing in it yet: an empty grid, not a draft being worked on. */
export function isUntouched(config: GridConfig, dayCount: number): boolean {
  return dayCount === 0 && !config.itineraryId && !config.clientId && !config.clientName && !config.tourName
}
