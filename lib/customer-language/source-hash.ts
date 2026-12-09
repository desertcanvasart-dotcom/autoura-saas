import { createHash } from 'node:crypto'

/** The sentence as it is compared: spaces folded, ends trimmed. */
export const normalizeSource = (s: string): string => s.replace(/\s+/g, ' ').trim()

/** The key of an English sentence: an edited sentence is another key. */
export const sourceHash = (s: string): string => createHash('sha256').update(normalizeSource(s)).digest('hex')
