import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { assignOnReply, recordEmailSender, fillEmailSenders, emailThreadPeople, senderNames } from '@/lib/inbox/who-replied'
import { fakeDb } from './fake-inbox-db'

const people = () => ({
  team_members: [
    { id: 'm1', tenant_id: 't1', name: 'Mona', email: 'mona@x.com', user_id: 'u1', is_active: true },
    { id: 'm2', tenant_id: 't1', name: 'Ali', email: 'Ali_K@x.com', user_id: null, is_active: true },
    { id: 'm3', tenant_id: 't1', name: 'Gone', email: 'gone@x.com', user_id: 'u3', is_active: false },
  ],
  user_profiles: [
    { id: 'u1', full_name: 'Mona Profile', email: 'mona@x.com' },
    { id: 'u2', full_name: 'Ali Profile', email: 'ali_k@x.com' },
    { id: 'u3', full_name: 'Gone', email: 'gone@x.com' },
  ],
  whatsapp_conversations: [{ id: 'c1', tenant_id: 't1', assigned_team_member_id: null }],
  unified_conversations: [{ id: 'e1', tenant_id: 't1', assigned_team_member_id: null }],
})
const wa = { tenantId: 't1', channel: 'whatsapp' as const, conversationId: 'c1' }

describe('the first person to answer owns the conversation', () => {
  it('assigns it, and writes it in the activity log', async () => {
    const db = fakeDb(people())
    expect(await assignOnReply(db, { ...wa, userId: 'u1' })).toMatchObject({ id: 'm1', name: 'Mona' })
    expect(db.tables.whatsapp_conversations[0].assigned_team_member_id).toBe('m1')
    expect(db.tables.conversation_activity[0]).toMatchObject({ conversation_id: 'c1', team_member_id: 'm1', action_type: 'auto_assigned' })
  })
  it('never takes one from a colleague', async () => {
    const db = fakeDb(people())
    await assignOnReply(db, { ...wa, userId: 'u1' })
    expect(await assignOnReply(db, { ...wa, userId: 'u2' })).toBeNull()
    expect(db.tables.whatsapp_conversations[0].assigned_team_member_id).toBe('m1')
  })
  it('finds a team member by email when no login is linked', async () => {
    expect(await assignOnReply(fakeDb(people()), { ...wa, userId: 'u2' })).toMatchObject({ id: 'm2' })
  })
  it('leaves it for an inactive member, an automatic send, or another company', async () => {
    const db = fakeDb(people())
    expect(await assignOnReply(db, { ...wa, userId: 'u3' })).toBeNull()
    expect(await assignOnReply(db, { ...wa, userId: null })).toBeNull()
    expect(await assignOnReply(db, { ...wa, tenantId: 't2', userId: 'u1' })).toBeNull()
    expect(db.tables.whatsapp_conversations[0].assigned_team_member_id).toBeNull()
  })
})

describe('names', () => {
  it('are the team member’s, else the profile’s', async () => {
    const names = await senderNames(fakeDb(people()), 't1', ['u1', 'u2', null, 'nobody'])
    expect([...names]).toEqual([['u1', 'Mona'], ['u2', 'Ali Profile']])
  })
})

describe('an email from the shared mailbox', () => {
  const sent = { tenantId: 't1', userId: 'u1', gmailMessageId: 'g1', gmailThreadId: 'th1' }

  it('gets its sender when the sync files it later', async () => {
    const db = fakeDb(people(), { email_send_claims: ['request_key'] })
    await recordEmailSender(db, sent)
    expect(db.tables.email_send_claims[0]).toMatchObject({ user_id: 'u1', gmail_message_id: 'g1', status: 'sent' })
    expect(db.tables.email_send_claims[0].body_hash).toBeUndefined()

    db.tables.email_send_claims[0].created_at = new Date().toISOString()
    db.tables.email_messages = [{ tenant_id: 't1', gmail_message_id: 'g1', gmail_thread_id: 'th1', unified_conversation_id: 'e1', sent_by: null }]
    expect(await fillEmailSenders(db, 't1', ['g1', 'g2'])).toBe(1)
    expect(db.tables.email_messages[0].sent_by).toBe('u1')
    expect(db.tables.unified_conversations[0].assigned_team_member_id).toBe('m1')
  })

  it('assigns a known thread at once, and the open thread says who', async () => {
    const db = fakeDb({ ...people(), email_messages: [{ tenant_id: 't1', gmail_message_id: 'g0', gmail_thread_id: 'th1', unified_conversation_id: 'e1', sent_by: null }], copilot_auto_replies: [{ tenant_id: 't1', sent_message_id: 'g9' }] })
    await recordEmailSender(db, sent)
    const seen = await emailThreadPeople(db, 't1', 'th1', ['g0', 'g1', 'g9'])
    expect(seen.assignedTo).toMatchObject({ name: 'Mona' })
    expect(seen.sentBy.g1).toEqual({ userId: 'u1', name: 'Mona' })
    expect(seen.sentBy.g9.name).toContain('Copilot')
    expect(seen.sentBy.g0).toBeUndefined()
  })

  it('never throws: the email has already gone', async () => {
    const broken = { from() { throw new Error('down') } }
    await expect(recordEmailSender(broken, sent)).resolves.toBeUndefined()
    await expect(assignOnReply(broken, { ...wa, userId: 'u1' })).resolves.toBeNull()
  })
})

describe('every way a person sends', () => {
  it('records or assigns', () => {
    const src = (p: string) => readFileSync(p, 'utf8')
    for (const p of ['app/api/whatsapp/messages/route.ts', 'app/api/whatsapp/voice-note/route.ts', 'app/api/whatsapp/attachment/route.ts', 'app/api/whatsapp/conversations/[id]/follow-up/route.ts', 'lib/whatsapp-chat-record.ts']) {
      expect(src(p), p).toContain('assignOnReply(')
    }
    for (const p of ['app/api/gmail/send/route.ts', 'app/api/cron/scheduled-send/route.ts']) expect(src(p), p).toContain('recordEmailSender(')
  })
})
