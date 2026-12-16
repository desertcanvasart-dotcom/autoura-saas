// ============================================
// Where the grid keeps its unsaved trip in this browser
// ============================================
// The grid keeps its working copy in localStorage. It used one fixed pair of
// keys for every company, so a person in two companies (or two logins on one
// browser) opened one company's unsaved trip, client name, email and phone
// included, inside the other (seen 2026-12-13: a client's draft in the demo
// company). Nothing a company sees may be global: the copy is now kept per
// company and per person.
//
// A copy saved under the old keys has no company on it. It moves to this
// company only when the trip or client it names is this company's (the
// server answers for that); otherwise it is dropped, never shown.

/** The old, shared keys. Read once to move or drop what they hold. */
export const LEGACY_DRAFT_KEYS = { config: 'pricing-grid-config', days: 'pricing-grid-days' } as const

export interface DraftKeys { config: string; days: string }

/** This company's and this person's keys for the grid's draft. */
export function draftKeys(tenantId: string, userId: string): DraftKeys {
  if (!tenantId || !userId) throw new Error('draftKeys needs a company and a user')
  return {
    config: `${LEGACY_DRAFT_KEYS.config}:${tenantId}:${userId}`,
    days: `${LEGACY_DRAFT_KEYS.days}:${tenantId}:${userId}`,
  }
}

/** What an old draft says about whose it is. */
export interface LegacyDraftIds {
  itineraryId?: string | null
  clientId?: string | null
  ownerId?: string | null
}

/**
 * Whether the old draft's trip (or, with no trip, its client) is this
 * company's: true / false as the server answers, undefined when it could not
 * be asked (offline).
 */
export type BelongsCheck = (kind: 'itinerary' | 'client', id: string) => Promise<boolean | undefined>

export type LegacyOutcome = 'none' | 'moved' | 'dropped' | 'kept'

/** The decision alone, once the server has answered. Pure. */
export function legacyDecision(
  draft: LegacyDraftIds,
  userId: string,
  belongs: boolean | undefined | 'unasked',
): 'move' | 'drop' | 'keep' {
  if (draft.ownerId && draft.ownerId !== userId) return 'drop'
  // Nothing on it says which company it is: never guess.
  if (belongs === 'unasked') return 'drop'
  if (belongs === undefined) return 'keep'
  return belongs ? 'move' : 'drop'
}

/**
 * Move the old shared draft into this company's keys, or drop it. Runs before
 * the grid reads its draft. 'kept' leaves it for the next visit (the server
 * could not be asked); nothing is shown meanwhile.
 */
export async function settleLegacyDraft(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
  keys: DraftKeys,
  userId: string,
  belongsHere: BelongsCheck,
): Promise<LegacyOutcome> {
  let rawConfig: string | null
  let rawDays: string | null
  try {
    rawConfig = storage.getItem(LEGACY_DRAFT_KEYS.config)
    rawDays = storage.getItem(LEGACY_DRAFT_KEYS.days)
  } catch {
    return 'none'
  }
  if (rawConfig === null && rawDays === null) return 'none'

  const drop = (): LegacyOutcome => {
    try {
      storage.removeItem(LEGACY_DRAFT_KEYS.config)
      storage.removeItem(LEGACY_DRAFT_KEYS.days)
    } catch { /* ignore */ }
    return 'dropped'
  }

  let draft: LegacyDraftIds = {}
  try {
    draft = rawConfig ? (JSON.parse(rawConfig) ?? {}) : {}
  } catch {
    return drop()
  }

  let belongs: boolean | undefined | 'unasked' = 'unasked'
  if (!(draft.ownerId && draft.ownerId !== userId)) {
    try {
      if (draft.itineraryId) belongs = await belongsHere('itinerary', draft.itineraryId)
      else if (draft.clientId) belongs = await belongsHere('client', draft.clientId)
    } catch {
      belongs = undefined
    }
  }

  const decision = legacyDecision(draft, userId, belongs)
  if (decision === 'keep') return 'kept'
  if (decision === 'drop') return drop()

  try {
    // A draft already kept under this company's keys is newer: it wins.
    if (storage.getItem(keys.config) === null && storage.getItem(keys.days) === null) {
      if (rawConfig !== null) storage.setItem(keys.config, rawConfig)
      if (rawDays !== null) storage.setItem(keys.days, rawDays)
    }
  } catch { /* ignore */ }
  drop()
  return 'moved'
}

/** The page's server check: a trip or client this company can open is its own. */
export const belongsViaApi: BelongsCheck = async (kind, id) => {
  const path = kind === 'itinerary' ? `/api/itineraries/${encodeURIComponent(id)}` : `/api/clients/${encodeURIComponent(id)}`
  let res: Response
  try {
    res = await fetch(path)
  } catch {
    return undefined
  }
  if (!res.ok) return false
  if (kind === 'client') return true
  const json = await res.json().catch(() => null)
  return Boolean(json?.success && json.data)
}
