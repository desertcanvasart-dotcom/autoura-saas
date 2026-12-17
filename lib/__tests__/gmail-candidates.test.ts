import { describe, it, expect } from 'vitest'
import { collectCandidates, storedIds, downloadMessages, MAX_HISTORY_MESSAGES, type Gmail } from '@/lib/email/gmail-candidates'

// Stage 0 of the owner dashboard (2026-09-25). Checked live first: nothing was
// missing from the store — but every scheduled run downloaded every recent
// message in full to find it already stored, a failed download was swallowed
// by `catch {}`, and no history id was ever written.

type Msg = { id: string; threadId?: string; labelIds?: string[]; from?: string }

function fakeGmail(opts: {
  historyId?: string
  history?: Msg[] | { status: number }
  listing?: Msg[]
  failGet?: Set<string>
  goneGet?: Set<string>
  full?: Record<string, Msg>
}) {
  const calls = { list: 0, historyList: 0, getFull: [] as string[], getMeta: [] as string[] }
  const gmail = {
    users: {
      getProfile: async () => ({ data: { historyId: opts.historyId ?? '900' } }),
      history: {
        list: async () => {
          calls.historyList++
          if (opts.history && !Array.isArray(opts.history)) throw Object.assign(new Error('gone'), { code: opts.history.status })
          return { data: { history: [{ messagesAdded: (opts.history ?? []).map(m => ({ message: m })) }] } }
        },
      },
      messages: {
        list: async () => { calls.list++; return { data: { messages: opts.listing ?? [] } } },
        get: async ({ id, format }: { id: string; format: string }) => {
          if (format === 'metadata') {
            calls.getMeta.push(id)
            const m = [...(Array.isArray(opts.history) ? opts.history : [])].find(x => x.id === id)
            return { data: { payload: { headers: [{ name: 'From', value: m?.from ?? '' }] } } }
          }
          calls.getFull.push(id)
          if (opts.failGet?.has(id)) throw new Error('backend error')
          if (opts.goneGet?.has(id)) throw Object.assign(new Error('Requested entity was not found.'), { code: 404 })
          const m = opts.full?.[id] ?? { id, labelIds: ['INBOX'] }
          return { data: { id, threadId: m.threadId ?? `t-${id}`, labelIds: m.labelIds ?? ['INBOX'] } }
        },
      },
    },
  } as unknown as Gmail
  return { gmail, calls }
}

const base = { mainQuery: 'after:2026/09/22', rescueQueries: [], maxResults: 50, knownSenders: new Set<string>() }

describe('which messages a run considers', () => {
  it('scheduled run with a history id: only what Gmail added since — no listing', async () => {
    const { gmail, calls } = fakeGmail({ history: [{ id: 'a', threadId: 't1', labelIds: ['INBOX'] }] })
    const c = await collectCandidates(gmail, { ...base, useHistory: true, startHistoryId: '800' })
    expect(c).toMatchObject({ mode: 'history', historyId: '900', truncated: false })
    expect(c.refs.map(r => r.id)).toEqual(['a'])
    expect(calls.list).toBe(0)
  })

  it('drafts, spam and trash are never candidates', async () => {
    const { gmail } = fakeGmail({ history: [
      { id: 'd', labelIds: ['DRAFT'] }, { id: 's', labelIds: ['SPAM'] }, { id: 't', labelIds: ['TRASH'] }, { id: 'ok', labelIds: ['INBOX'] },
    ] })
    const c = await collectCandidates(gmail, { ...base, useHistory: true, startHistoryId: '800' })
    expect(c.refs.map(r => r.id)).toEqual(['ok'])
  })

  it('promotions/social/forums only when the sender is already on record', async () => {
    const { gmail, calls } = fakeGmail({ history: [
      { id: 'promo', labelIds: ['CATEGORY_PROMOTIONS'], from: 'Deals <deals@shop.com>' },
      { id: 'client', labelIds: ['CATEGORY_SOCIAL'], from: 'Narcis <poch.narcis@gmail.com>' },
    ] })
    const c = await collectCandidates(gmail, { ...base, knownSenders: new Set(['poch.narcis@gmail.com']), useHistory: true, startHistoryId: '800' })
    expect(c.refs.map(r => r.id)).toEqual(['client'])
    expect(calls.getMeta.sort()).toEqual(['client', 'promo'])
  })

  it('a history id Gmail no longer has (404) or never accepted (400) falls back to the date window', async () => {
    for (const status of [404, 400]) {
      const { gmail, calls } = fakeGmail({ history: { status }, listing: [{ id: 'x', threadId: 't' }] })
      const c = await collectCandidates(gmail, { ...base, useHistory: true, startHistoryId: '1' })
      expect(c.mode).toBe('listing')
      expect(c.fellBackBecause).toMatch(status === 404 ? /too old/ : /not accepted/)
      expect(c.refs.map(r => r.id)).toEqual(['x'])
      expect(calls.list).toBe(1)
    }
  })

  it('any other history error is the run failing — never swallowed', async () => {
    const { gmail } = fakeGmail({ history: { status: 500 } })
    await expect(collectCandidates(gmail, { ...base, useHistory: true, startHistoryId: '1' })).rejects.toThrow()
  })

  it('no stored id (first run) or a manual sync: the date window', async () => {
    const { gmail, calls } = fakeGmail({ listing: [{ id: 'x' }] })
    expect((await collectCandidates(gmail, { ...base, useHistory: true, startHistoryId: null })).mode).toBe('listing')
    expect(calls.historyList).toBe(0)
    // A manual sync with a stored id still lists the window; Gmail's history
    // is read once, only for what was read or deleted since.
    expect((await collectCandidates(gmail, { ...base, useHistory: false, startHistoryId: '5' })).mode).toBe('listing')
    expect(calls.historyList).toBe(1)
  })

  it('more history than one run takes: stops after a page, and says where to carry on from', async () => {
    const page = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: `m${from + i}`, labelIds: ['INBOX'] }))
    let call = 0
    const gmail = {
      users: {
        getProfile: async () => ({ data: { historyId: '900' } }),
        history: {
          list: async () => {
            call++
            return call === 1
              ? { data: { history: [{ id: '850', messagesAdded: page(0, MAX_HISTORY_MESSAGES + 20).map(m => ({ message: m })) }], nextPageToken: 'p2' } }
              : { data: { history: [{ id: '870', messagesAdded: page(1000, 5).map(m => ({ message: m })) }] } }
          },
        },
        messages: { list: async () => ({ data: {} }), get: async () => ({ data: {} }) },
      },
    } as unknown as Gmail
    const c = await collectCandidates(gmail, { ...base, useHistory: true, startHistoryId: '800' })
    // The whole page is kept: the id advances past it, so nothing may be dropped.
    expect(c.refs).toHaveLength(MAX_HISTORY_MESSAGES + 20)
    expect(c.truncated).toBe(true)
    expect(c.resumeHistoryId).toBe('850')
    expect(call).toBe(1)
  })

  it('a large backlog with nothing more to read is not truncated: the id advances', async () => {
    const many = Array.from({ length: MAX_HISTORY_MESSAGES + 20 }, (_, i) => ({ id: `m${i}`, labelIds: ['INBOX'] }))
    const { gmail } = fakeGmail({ history: many })
    const c = await collectCandidates(gmail, { ...base, useHistory: true, startHistoryId: '800' })
    expect(c.refs).toHaveLength(MAX_HISTORY_MESSAGES + 20)
    expect(c.truncated).toBe(false)
  })
})

describe('only new mail is downloaded, and failures are counted', () => {
  it('the store is checked in one query per 100 ids, scoped to the company', async () => {
    const queries: { tenant: unknown; ids: string[] }[] = []
    const db = {
      from: () => {
        const q: { tenant?: unknown; ids?: string[] } = {}
        const chain = {
          select: () => chain,
          eq: (_c: string, v: unknown) => { q.tenant = v; return chain },
          in: async (_c: string, ids: string[]) => { queries.push({ tenant: q.tenant, ids }); return { data: ids.filter(i => i.endsWith('0')).map(i => ({ gmail_message_id: i })), error: null } },
        }
        return chain
      },
    }
    const ids = Array.from({ length: 250 }, (_, i) => `id${i}`)
    const stored = await storedIds(db, 't1', ids)
    expect(queries.map(q => q.ids.length)).toEqual([100, 100, 50])
    expect(queries.every(q => q.tenant === 't1')).toBe(true)
    expect(stored.size).toBe(25)
  })

  it('a failed download is counted (it used to vanish in catch {}); a draft is skipped', async () => {
    const { gmail, calls } = fakeGmail({ failGet: new Set(['b']), full: { c: { id: 'c', labelIds: ['DRAFT'] } } })
    const r = await downloadMessages(gmail, [{ id: 'a', threadId: null }, { id: 'b', threadId: null }, { id: 'c', threadId: null }])
    expect(r.messages.map(m => m.id)).toEqual(['a'])
    expect(r.failed).toBe(1)
    expect(r.skipped).toBe(1)
    expect(calls.getFull.sort()).toEqual(['a', 'b', 'c'])
    expect(r.reasons).toEqual(['b: backend error'])
  })

  it('a message deleted since the history listed it is gone, not failed (live 2026-09-30)', async () => {
    // Counted as failed, it held the history id back and failed every
    // scheduled run on the same message.
    const { gmail } = fakeGmail({ goneGet: new Set(['b']) })
    const r = await downloadMessages(gmail, [{ id: 'a', threadId: null }, { id: 'b', threadId: null }])
    expect(r.messages.map(m => m.id)).toEqual(['a'])
    expect(r.failed).toBe(0)
    expect(r.gone).toBe(1)
    expect(r.reasons).toEqual([])
  })
})
