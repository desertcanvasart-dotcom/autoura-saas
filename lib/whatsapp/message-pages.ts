// The WhatsApp chat shows a conversation's newest page of messages and loads
// older pages on request ("Show older messages"). Pure, so it is tested.
//
// The 15-second refetch asks for the newest page again; merging keeps the
// older pages the reader already loaded instead of dropping them.

/** Messages per page: the newest page, and each older one. */
export const MESSAGE_PAGE = 50

interface Paged {
  id: string
  conversation_id: string
  sent_at: string
}

const byTime = <T extends Paged>(a: T, b: T) => (a.sent_at < b.sent_at ? -1 : a.sent_at > b.sent_at ? 1 : 0)

/**
 * The newest page fetched again, with the older messages already shown kept in
 * front of it. The newest page wins for any message in both (its status may
 * have changed). Messages of another conversation are dropped.
 */
export function mergeNewest<T extends Paged>(shown: T[], newest: T[], conversationId: string): T[] {
  if (newest.length === 0) return shown.filter(m => m.conversation_id === conversationId)
  const ids = new Set(newest.map(m => m.id))
  const oldestNew = newest[0].sent_at
  const older = shown.filter(m => m.conversation_id === conversationId && !ids.has(m.id) && m.sent_at <= oldestNew)
  return [...older, ...newest].sort(byTime)
}

/** An older page put in front of what is shown, without repeats. */
export function prependOlder<T extends Paged>(shown: T[], older: T[]): T[] {
  const ids = new Set(shown.map(m => m.id))
  return [...older.filter(m => !ids.has(m.id)), ...shown].sort(byTime)
}

/** Whether a fetched page suggests there are more messages before it. */
export function mayHaveOlder(pageLength: number, added = pageLength): boolean {
  return pageLength >= MESSAGE_PAGE && added > 0
}
