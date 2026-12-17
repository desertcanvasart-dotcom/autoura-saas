import { describe, it, expect } from 'vitest'
import {
  noteAdded, noteRemoved, noteDeleted, labelsAfter, flagsFor, isHiddenMail,
  applyGmailChanges, pushToGmail, type MailChanges,
} from '@/lib/email/mail-state'
import { collectCandidates, type Gmail } from '@/lib/email/gmail-candidates'

// Read, starred and deleted were written once, when a message was saved.

const delta = (fn: (c: MailChanges) => void) => { const c: MailChanges = new Map(); fn(c); return c.get('m1')! }

describe('what a change in Gmail does to a saved message', () => {
  it('read in Gmail: the saved message is read', () => {
    const d = delta(c => noteRemoved(c, 'm1', ['UNREAD']))
    const labels = labelsAfter(['INBOX', 'UNREAD'], d)
    expect(labels).toEqual(['INBOX'])
    expect(flagsFor(labels, d, { is_read: false, is_starred: false })).toEqual({ is_read: true, is_starred: false })
  })

  it('the last change wins: read, then marked unread again', () => {
    const d = delta(c => { noteRemoved(c, 'm1', ['UNREAD']); noteAdded(c, 'm1', ['UNREAD']) })
    const labels = labelsAfter(['INBOX'], d)
    expect(flagsFor(labels, d, { is_read: true, is_starred: false }).is_read).toBe(false)
  })

  it('a change that says nothing of UNREAD leaves read as it was', () => {
    // A message saved before labels were kept has none: not "unread", not "read".
    const d = delta(c => noteAdded(c, 'm1', ['STARRED']))
    const labels = labelsAfter(null, d)
    expect(flagsFor(labels, d, { is_read: false, is_starred: false })).toEqual({ is_read: false, is_starred: true })
  })

  it('to Trash, to Spam or deleted for good: hidden, and nobody\'s unread mail', () => {
    const trashed = delta(c => noteAdded(c, 'm1', ['TRASH']))
    expect(isHiddenMail(labelsAfter(['INBOX', 'UNREAD'], trashed))).toBe(true)
    expect(flagsFor(labelsAfter(['INBOX', 'UNREAD'], trashed), trashed, { is_read: false, is_starred: false }).is_read).toBe(true)
    const gone = delta(c => noteDeleted(c, 'm1'))
    expect(isHiddenMail(labelsAfter(['INBOX'], gone))).toBe(true)
  })

  it('out of the Trash again: shown again', () => {
    const d = delta(c => noteRemoved(c, 'm1', ['TRASH']))
    expect(isHiddenMail(labelsAfter(['TRASH', 'UNREAD'], d))).toBe(false)
    expect(isHiddenMail(null)).toBe(false)
  })
})

function fakeDb(rows: Array<Record<string, unknown>>) {
  const updates: Array<{ table: string; patch: Record<string, unknown>; id: unknown }> = []
  const db = {
    from(table: string) {
      const state: { patch?: Record<string, unknown>; head?: boolean; filters: Record<string, unknown> } = { filters: {} }
      const chain: Record<string, unknown> = {
        select: (_c: string, o?: { head?: boolean }) => { state.head = o?.head; return chain },
        update: (patch: Record<string, unknown>) => { state.patch = patch; return chain },
        eq: (col: string, v: unknown) => {
          state.filters[col] = v
          if (state.patch && col === 'id') {
            updates.push({ table, patch: state.patch, id: v })
            const row = rows.find(r => r.id === v)
            if (row && table === 'email_messages') Object.assign(row, state.patch)
            return Promise.resolve({ error: null })
          }
          return chain
        },
        in: (_c: string, ids: string[]) => Promise.resolve({ data: rows.filter(r => ids.includes(r.gmail_message_id as string)), error: null }),
        then: (resolve: (v: unknown) => void) => resolve({
          count: rows.filter(r => r.unified_conversation_id === state.filters.unified_conversation_id && r.direction === 'inbound' && r.is_read === false).length,
          error: null,
        }),
      }
      return chain
    },
  }
  return { db, updates }
}

describe('applyGmailChanges', () => {
  it('updates the saved messages and puts the unread count right', async () => {
    const rows = [
      { id: 'r1', gmail_message_id: 'm1', labels: ['INBOX', 'UNREAD'], is_read: false, is_starred: false, unified_conversation_id: 'c1', direction: 'inbound' },
      { id: 'r2', gmail_message_id: 'm2', labels: ['INBOX', 'UNREAD'], is_read: false, is_starred: false, unified_conversation_id: 'c1', direction: 'inbound' },
    ]
    const { db, updates } = fakeDb(rows)
    const changes: MailChanges = new Map()
    noteRemoved(changes, 'm1', ['UNREAD'])
    noteAdded(changes, 'not-saved', ['STARRED'])
    const out = await applyGmailChanges(db, 't1', changes)
    expect(out.updated).toBe(1)
    expect([...out.stored]).toEqual(['m1'])
    expect(rows[0]).toMatchObject({ is_read: true, labels: ['INBOX'] })
    expect(updates.find(u => u.table === 'unified_conversations')?.patch).toEqual({ unread_messages: 1 })
  })

  it('writes nothing when nothing changed', async () => {
    const rows = [{ id: 'r1', gmail_message_id: 'm1', labels: ['INBOX'], is_read: true, is_starred: false, unified_conversation_id: 'c1', direction: 'inbound' }]
    const { db, updates } = fakeDb(rows)
    const changes: MailChanges = new Map()
    noteRemoved(changes, 'm1', ['UNREAD'])
    expect((await applyGmailChanges(db, 't1', changes)).updated).toBe(0)
    expect(updates).toHaveLength(0)
  })
})

describe('pushToGmail', () => {
  it('tries the next mailbox when the first does not hold the mail', async () => {
    const calls: string[] = []
    const box = (name: string, ok: boolean) => async () => ({
      users: { messages: { batchModify: async () => { calls.push(name); if (!ok) throw new Error('not found') } } },
    }) as never
    expect(await pushToGmail([box('a', false), box('b', true), box('c', true)], ['m1', 'm1', ''], { removeLabelIds: ['UNREAD'] })).toBe(true)
    expect(calls).toEqual(['a', 'b'])
  })
  it('does nothing without ids or mailboxes', async () => {
    expect(await pushToGmail([], ['m1'], {})).toBe(false)
  })
})

describe('the sync reads what changed in Gmail, not only what arrived', () => {
  it('collects read, trashed and deleted, and saves mail taken out of Spam', async () => {
    let asked: string[] = []
    const gmail = {
      users: {
        getProfile: async () => ({ data: { historyId: '900' } }),
        history: {
          list: async (q: { historyTypes: string[] }) => {
            asked = q.historyTypes
            return { data: { history: [
              { id: '801', labelsRemoved: [{ message: { id: 'a', labelIds: ['INBOX'] }, labelIds: ['UNREAD'] }] },
              { id: '802', labelsAdded: [{ message: { id: 'b', labelIds: ['TRASH'] }, labelIds: ['TRASH'] }] },
              { id: '803', labelsRemoved: [{ message: { id: 'c', threadId: 'tc', labelIds: ['INBOX'] }, labelIds: ['SPAM'] }] },
              { id: '804', messagesDeleted: [{ message: { id: 'd' } }] },
            ] } }
          },
        },
        messages: { list: async () => ({ data: {} }), get: async () => ({ data: {} }) },
      },
    } as unknown as Gmail
    const c = await collectCandidates(gmail, { useHistory: true, startHistoryId: '800', mainQuery: '', rescueQueries: [], maxResults: 50, knownSenders: new Set() })
    expect(asked).toEqual(['messageAdded', 'labelAdded', 'labelRemoved', 'messageDeleted'])
    expect(c.changes.get('a')?.removed.has('UNREAD')).toBe(true)
    expect(c.changes.get('b')?.added.has('TRASH')).toBe(true)
    expect(c.changes.get('d')?.deleted).toBe(true)
    // Not spam after all: it is downloaded and saved.
    expect(c.refs.map(r => r.id)).toEqual(['c'])
  })
})
