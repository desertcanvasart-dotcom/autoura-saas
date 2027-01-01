// ============================================
// Attraction aliases — the part a browser may load
// ============================================
// The Settings screen is a client component. Everything it needs at RUN time
// lives here, and this file imports NOTHING: lib/pricing/alias-admin.ts pulls
// in the engine's alias loader, which pulls in the query memo, which needs
// node:async_hooks — and a production build refuses to put that in a browser
// bundle ("the chunking context does not support external modules"). Type
// checks and unit tests do not notice; only `next build` does.

// (A type is not loaded.)
import type { Phrase } from '@/lib/i18n/core'

export const COMBO_SEPARATOR = ' + '
export const MAX_ALIAS_LENGTH = 120

export interface FeeName { attraction_name: string; city?: string | null }

export type AliasHealth =
  | { ok: true; fees: string[] }
  /** `said` is the same sentence as a phrase, for the reader's language. */
  | { ok: false; problem: string; said?: Phrase }

export interface UnresolvedWording {
  wording: string
  /** What the engine actually looks up, when an alias already rewrites it. */
  lookedUpAs: string
  days: number
  tours: string[]
  reason: 'no_fee' | 'several_fees'
  candidates: string[]
}

export function canonicalParts(canonical: string): string[] {
  return canonical.split(COMBO_SEPARATOR).map(p => p.trim()).filter(Boolean)
}
