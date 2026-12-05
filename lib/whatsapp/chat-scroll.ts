// When the WhatsApp chat may move the reader's scroll position.
//
// The chat refetches its messages every 15 seconds. That always hands React a
// new array, even when nothing new arrived, so "scroll to the bottom whenever
// the messages change" dragged a reader back down every poll while they read
// older messages. The rule now: the view moves only when the chat was just
// opened, when the user sent a message themselves, or when a NEW message
// arrived while they were already at (or very near) the bottom. A new message
// that arrives while they are reading higher up leaves the view where it is
// and shows a "new messages" button instead.

/** How close to the bottom (px) still counts as "at the bottom". */
export const NEAR_BOTTOM_PX = 80

export interface ScrollBox {
  scrollTop: number
  scrollHeight: number
  clientHeight: number
}

export function isNearBottom(el: ScrollBox, threshold = NEAR_BOTTOM_PX): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight <= threshold
}

/**
 * - jump:   go to the bottom (a chat was just opened)
 * - follow: go to the bottom (new message, and the reader was at the bottom or sent it)
 * - notify: leave the view alone, show the "new messages" button
 * - stay:   leave the view alone (nothing new: a refetch or a re-render)
 */
export type ScrollAction = 'jump' | 'follow' | 'notify' | 'stay'

export interface ScrollDecisionInput {
  /** A chat was opened and its messages have not been shown yet. */
  opening: boolean
  /** The last message id the view showed before this change (null = none). */
  prevLastId: string | null
  /** The last message id now. */
  nextLastId: string | null
  /** The reader was at (or near) the bottom before this change. */
  atBottom: boolean
  /** The user has just sent a message from this screen. */
  sentByMe: boolean
}

export function decideScroll(i: ScrollDecisionInput): ScrollAction {
  if (i.opening) return i.nextLastId ? 'jump' : 'stay'
  const newArrived = i.nextLastId !== null && i.nextLastId !== i.prevLastId
  if (!newArrived) return 'stay'
  if (i.sentByMe || i.atBottom) return 'follow'
  return 'notify'
}
