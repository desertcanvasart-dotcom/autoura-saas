// The WhatsApp list shows each chat's newest message (2026-12-25). It read a
// last_message column that does not exist, so every chat said "No messages yet".
import { describe, it, expect, vi, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { attachLastMessages, previewLine } from '@/lib/whatsapp/last-message'

function reader(result: { data: unknown; error: { message: string } | null }) {
  const calls: unknown[][] = []
  const step = (name: string) => (...args: unknown[]) => { calls.push([name, ...args]); return name === 'limit' ? Promise.resolve(result) : chain }
  const chain: Record<string, unknown> = {}
  for (const n of ['select', 'in', 'order', 'limit']) chain[n] = step(n)
  return { db: { from: step('from') }, calls }
}

afterEach(() => vi.restoreAllMocks())

describe('previewLine', () => {
  it('puts a text on one line', () => {
    expect(previewLine({ message_body: ' Hello\n\nthere ' })).toBe('Hello there')
  })
  it('names a file that came without words', () => {
    expect(previewLine({ media_type: 'image/jpeg', media_url: 'x' })).toBe('📎 Photo')
    expect(previewLine({ media_type: 'application/pdf', media_storage_path: 'x', media_filename: 'passport.pdf' })).toBe('📎 passport.pdf')
    expect(previewLine({ media_type: 'audio/ogg; codecs=opus', media_storage_path: 'x' })).toBe('🎤 Voice message')
  })
  it('shows what a voice note said, and a caption with its file', () => {
    expect(previewLine({ media_type: 'audio/ogg', media_url: 'x', metadata: { transcript: { status: 'done', text: 'Two rooms please' } } })).toBe('🎤 Two rooms please')
    expect(previewLine({ message_body: 'My passport', media_type: 'image/png', media_url: 'x' })).toBe('📎 My passport')
  })
  it('shortens a long text without cutting an emoji in half', () => {
    const line = previewLine({ message_body: '🐪'.repeat(200) })
    expect([...line]).toHaveLength(121)
    expect(line.endsWith('🐪…')).toBe(true)
  })
})

describe('attachLastMessages', () => {
  it('gives each chat its own newest message, and null to a chat with none', async () => {
    const { db, calls } = reader({ data: [
      { id: 'b', whatsapp_messages: [] },
      { id: 'a', whatsapp_messages: [{ message_body: 'Test 4' }] },
    ], error: null })
    const rows = await attachLastMessages(db, [{ id: 'a', n: 1 }, { id: 'b', n: 2 }])
    expect(rows).toEqual([{ id: 'a', n: 1, last_message: 'Test 4' }, { id: 'b', n: 2, last_message: null }])
    expect(calls).toContainEqual(['in', 'id', ['a', 'b']])
    expect(calls).toContainEqual(['order', 'sent_at', { referencedTable: 'whatsapp_messages', ascending: false }])
    expect(calls).toContainEqual(['limit', 1, { referencedTable: 'whatsapp_messages' }])
  })
  it('never says there are no messages when there is one it cannot describe', async () => {
    const { db } = reader({ data: [{ id: 'a', whatsapp_messages: [{ message_body: '' }] }], error: null })
    expect((await attachLastMessages(db, [{ id: 'a' }]))[0].last_message).toBe('Message')
  })
  it('keeps the inbox when the previews cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { db } = reader({ data: null, error: { message: 'boom' } })
    expect(await attachLastMessages(db, [{ id: 'a' }])).toEqual([{ id: 'a', last_message: null }])
    expect(console.error).toHaveBeenCalled()
  })
  it('reads nothing for an empty list', async () => {
    const { db, calls } = reader({ data: [], error: null })
    expect(await attachLastMessages(db, [])).toEqual([])
    expect(calls).toEqual([])
  })
})

describe('wiring', () => {
  it('the list route attaches the previews', () => {
    expect(readFileSync('app/api/whatsapp/conversations/route.ts', 'utf8')).toMatch(/attachLastMessages\(supabase, conversations\)/)
  })
  it('assigning a chat keeps its preview', () => {
    expect(readFileSync('app/inbox/_views/WhatsAppView.tsx', 'utf8')).toContain('{ ...c, ...data.conversation }')
  })
})
