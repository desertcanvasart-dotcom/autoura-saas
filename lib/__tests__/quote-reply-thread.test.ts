import { beforeEach, describe, expect, it, vi } from 'vitest'

const gmail = vi.hoisted(() => ({ send: vi.fn() }))
const headers = vi.hoisted(() => ({ inReplyTo: '<a@x>' as string | null }))
vi.mock('@/lib/gmail-mailbox', () => ({ gmailForTokens: async () => ({ users: { messages: { send: gmail.send } } }) }))
vi.mock('@/lib/email/threading', async o => ({ ...(await o<object>()), replyHeaders: async () => ({ ...headers, references: headers.inReplyTo }) }))
vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => db() }))
vi.mock('@/lib/inbox/who-replied', () => ({ recordEmailSender: async () => undefined }))

import { findReplyThread, sendInThread } from '@/lib/quotes/reply-thread'
import { replySubject, sameSubject } from '@/lib/quotes/reply-subject'

let last: object | null
let tokens: object | null
const filed: object[] = []
const db = () => ({
  from: (t: string) => {
    const q: Record<string, unknown> = {}
    for (const k of ['select', 'eq', 'ilike', 'not', 'gte', 'order', 'limit', 'update']) q[k] = () => q
    q.maybeSingle = async () => ({ data: t === 'gmail_tokens' ? tokens : last, error: null })
    q.insert = async (r: object) => { filed.push(r); return { error: null } }
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(ok)
    return q
  },
}) as never
const find = (userId: string | null = 'u') => findReplyThread(db(), { tenantId: 't', userId, to: 'ana@example.com' })
const send = async () => sendInThread(db(), (await find())!, { tenantId: 't', userId: 'u', to: 'ana@example.com', subject: 'Re: Our trip', html: '<p>Hi</p>', attachments: [] })

beforeEach(() => {
  last = { gmail_thread_id: 'th', subject: 'Our trip', unified_conversation_id: 'conv' }
  tokens = { email: 'Sales@example.com' }
  headers.inReplyTo = '<a@x>'
  filed.length = 0
  gmail.send.mockReset().mockResolvedValue({ data: { id: 'm1', threadId: 'th' } })
})

describe('a quote as a reply in the customer’s thread', () => {
  it('finds it, and only when this person’s mailbox holds it', async () => {
    expect(await find()).toMatchObject({ threadId: 'th', subject: 'Re: Our trip', mailbox: 'sales@example.com' })
    expect(await find(null)).toBeNull()
    headers.inReplyTo = null
    expect(await find()).toBeNull()
    headers.inReplyTo = '<a@x>'; tokens = null
    expect(await find()).toBeNull()
    tokens = {}; last = null
    expect(await find()).toBeNull()
  })

  it('goes in the thread and is filed in the conversation', async () => {
    expect(await send()).toEqual({ id: 'm1' })
    expect(gmail.send.mock.calls[0][0].requestBody.threadId).toBe('th')
    expect(filed[0]).toMatchObject({ unified_conversation_id: 'conv', direction: 'outbound', sent_by: 'u', body_text: 'Hi' })
  })

  it('refused by Gmail: sent the usual way. No answer: never a second email', async () => {
    gmail.send.mockRejectedValueOnce({ response: { status: 403 } })
    expect(await send()).toBe(false)
    gmail.send.mockRejectedValueOnce(new Error('socket hang up'))
    await expect(send()).rejects.toThrow(/look in the conversation/)
    gmail.send.mockRejectedValueOnce({ response: { status: 503 } })
    await expect(send()).rejects.toThrow()
  })

  it('the subject decides', () => {
    expect(replySubject('RE: Our trip')).toBe('RE: Our trip')
    expect(sameSubject('Re: Fwd: Our  trip', 'our trip')).toBe(true)
    expect(sameSubject('Your quote', 'Re: Our trip')).toBe(false)
  })
})
