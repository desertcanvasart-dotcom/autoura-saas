// ============================================
// The grid's draft in this browser, against the saved trip
// ============================================
// The grid keeps its working copy in the browser (localStorage), so two
// computers on the same login each reopened whatever they last had: one
// showed the trip as saved this morning, the other as saved last week
// (operator, 2026-12-05). And the copy had no owner, so the next person to
// sign in on the same browser opened the last person's quote.
//
// On opening, the copy is checked:
//  · it belongs to someone else            → start fresh;
//  · it is a saved trip the server has a newer save of, or one this
//    browser never recorded the save time of → open the saved trip;
//  · the saved trip is gone (deleted)     → keep the work as a new, unsaved
//    trip. It used to be cleared: a trip deleted while its pricing was open
//    took the pricing with it on the next reload (operator, 2026-12-15). The
//    copy is this company's and this person's (draft-storage), so it is never
//    another company's trip;
//  · otherwise (an unsaved new quote, or this browser has the latest save)
//    → keep it, unsaved edits and all.
//
// Pure: the page fetches the trip's header and acts on the answer.

export interface LocalDraft {
  itineraryId: string | null
  /** The server's updated_at when this browser last loaded or saved the trip. */
  serverUpdatedAt?: string | null
  /** Who made this draft. Unset on drafts from before this check. */
  ownerId?: string | null
}

/** The saved trip as the server has it; null when it is gone or not visible to this user. */
export type ServerTrip = { updated_at: string | null } | null

export type DraftDecision = 'keep' | 'reload' | 'clear' | 'detach'

export function draftDecision(local: LocalDraft, userId: string, server: ServerTrip | undefined): DraftDecision {
  if (local.ownerId && local.ownerId !== userId) return 'clear'
  if (!local.itineraryId) return 'keep'
  // undefined: the server could not be asked (offline) — leave the copy alone.
  if (server === undefined) return 'keep'
  if (server === null) return 'detach'
  if (!local.serverUpdatedAt) return 'reload'
  const theirs = Date.parse(server.updated_at ?? '')
  const ours = Date.parse(local.serverUpdatedAt)
  if (!Number.isFinite(theirs) || !Number.isFinite(ours)) return 'keep'
  return theirs > ours ? 'reload' : 'keep'
}

/** The grid's address for a trip: a saved trip keeps its id, so a reload or a link opens it from the server. */
export function gridPath(itineraryId: string | null): string {
  return itineraryId ? `/pricing-grid?itinerary=${encodeURIComponent(itineraryId)}` : '/pricing-grid'
}
