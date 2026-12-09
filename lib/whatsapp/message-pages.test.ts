import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { mergeNewest, prependOlder, mayHaveOlder, MESSAGE_PAGE } from './message-pages'

const m = (id: string, t: number, conversation_id = 'c1', status = 'sent') =>
  ({ id, conversation_id, status, sent_at: new Date(Date.UTC(2026, 10, 1, 0, t)).toISOString() })

describe('older messages in the WhatsApp chat', () => {
  it('the 15-second refetch keeps the older pages the reader loaded', () => {
    const shown = [m('a', 1), m('b', 2), m('c', 3), m('d', 4)]
    const newest = [m('c', 3), m('d', 4, 'c1', 'read'), m('e', 5)]
    const merged = mergeNewest(shown, newest, 'c1')
    expect(merged.map(x => x.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(merged.find(x => x.id === 'd')?.status).toBe('read')
  })

  it('never keeps another conversation’s messages', () => {
    expect(mergeNewest([m('x', 1, 'c2')], [m('a', 2)], 'c1').map(x => x.id)).toEqual(['a'])
    expect(mergeNewest([m('x', 1, 'c2')], [], 'c1')).toEqual([])
  })

  it('an older page goes in front, without repeats, in time order', () => {
    const shown = [m('c', 3), m('d', 4)]
    expect(prependOlder(shown, [m('a', 1), m('b', 2), m('c', 3)]).map(x => x.id)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('offers more only after a full page that added something', () => {
    expect(mayHaveOlder(MESSAGE_PAGE)).toBe(true)
    expect(mayHaveOlder(MESSAGE_PAGE - 1)).toBe(false)
    expect(mayHaveOlder(MESSAGE_PAGE, 0)).toBe(false)
  })
})

describe('where the pages come from', () => {
  it('the chat asks for older messages up to the oldest one shown, and merges the refetch', () => {
    const view = readFileSync('app/inbox/_views/WhatsAppView.tsx', 'utf8')
    expect(view).toContain('&before=${encodeURIComponent(oldest.sent_at)}')
    expect(view).toContain('mergeNewest(prev, page, conversationId)')
    expect(readFileSync('app/api/whatsapp/messages/route.ts', 'utf8')).toContain("query.lte('sent_at', before)")
  })
  it('the Inbox view loads each channel’s newest messages, not its oldest', () => {
    const route = readFileSync('app/api/conversations/[id]/route.ts', 'utf8')
    expect(route).not.toMatch(/ascending: true \}\)\s*\n\s*\.limit\(messagesLimit\)/)
  })
})
