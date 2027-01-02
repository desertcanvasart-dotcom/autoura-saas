import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { currentMembership, currentMembershipSideBySide, type MembershipDb } from '@/lib/current-membership'

// ============================================
// The page frame's start-up asks side by side
// ============================================
// Measured on the live site on 2026-12-30: every page spent 2–3 seconds on
// five "who am I / which company" calls made one after another. The company
// lookup now takes one wait instead of two, and must still give exactly the
// answer the one-after-another lookup gives: the database's choice decides.

type Row = { tenant_id: string; user_id: string; status: string; role: string }

function db(rows: Row[], chosen: string | null, fail: { rpc?: boolean; list?: boolean } = {}) {
  const calls: string[] = []
  const query = (filters: Record<string, string> = {}) => {
    const match = () => rows.filter(r => Object.entries(filters).every(([k, v]) => (r as Record<string, string>)[k] === v))
    return {
      select: () => query(filters),
      eq: (col: string, value: string) => query({ ...filters, [col]: value }),
      maybeSingle: async () => { calls.push('single'); return { data: match()[0] ?? null, error: null } },
      then: (ok: (v: { data: Row[] | null; error: { message: string } | null }) => unknown) => {
        calls.push('list')
        return Promise.resolve(fail.list ? { data: null, error: { message: 'list failed' } } : { data: match(), error: null }).then(ok)
      },
    }
  }
  const client = {
    rpc: async () => { calls.push('rpc'); return fail.rpc ? { data: null, error: { message: 'rpc failed' } } : { data: chosen, error: null } },
    from: () => query(),
  }
  return { client: client as unknown as MembershipDb, calls }
}

const A: Row = { tenant_id: 'a', user_id: 'u', status: 'active', role: 'owner' }
const B: Row = { tenant_id: 'b', user_id: 'u', status: 'active', role: 'viewer' }
const GONE: Row = { tenant_id: 'c', user_id: 'u', status: 'suspended', role: 'admin' }
const OTHER: Row = { tenant_id: 'b', user_id: 'someone-else', status: 'active', role: 'owner' }

describe('currentMembershipSideBySide', () => {
  it.each([
    ['one company', [A], 'a'],
    ['two companies, the second chosen', [A, B], 'b'],
    ['no company', [], null],
    ['the chosen company is not an active membership', [A, GONE], 'c'],
    ['another person in the chosen company', [A, OTHER], 'b'],
  ])('gives the same answer as the one-after-another lookup: %s', async (_name, rows, chosen) => {
    const slow = await currentMembership<Row>(db(rows as Row[], chosen as string | null).client, 'u', '*')
    const fast = await currentMembershipSideBySide<Row>(db(rows as Row[], chosen as string | null).client, 'u', '*')
    expect(fast).toEqual(slow)
  })

  it('never picks a company itself: the database decides', async () => {
    const { data } = await currentMembershipSideBySide<Row>(db([A, B], 'b').client, 'u', '*')
    expect(data?.tenant_id).toBe('b')
  })

  it('asks both questions before either has answered', async () => {
    const { client, calls } = db([A], 'a')
    let answer: (v: { data: unknown; error: null }) => void = () => {}
    ;(client as unknown as { rpc: () => Promise<unknown> }).rpc = () => {
      calls.push('rpc')
      return new Promise(resolve => { answer = resolve })
    }
    const pending = currentMembershipSideBySide<Row>(client, 'u', '*')
    await new Promise(r => setTimeout(r, 0))
    // The company question is still open, and the list has already been asked.
    expect(calls).toEqual(['rpc', 'list'])
    answer({ data: 'a', error: null })
    expect((await pending).data?.tenant_id).toBe('a')
  })

  it('reports an error from either question', async () => {
    expect((await currentMembershipSideBySide<Row>(db([A], 'a', { rpc: true }).client, 'u', '*')).error?.message).toBe('rpc failed')
    expect((await currentMembershipSideBySide<Row>(db([A], 'a', { list: true }).client, 'u', '*')).error?.message).toBe('list failed')
  })
})

describe('the frame', () => {
  const ctx = readFileSync('app/contexts/TenantContext.tsx', 'utf8')
  const bell = readFileSync('components/NotificationBell.tsx', 'utf8')

  it('reads the company and its features side by side', () => {
    const block = ctx.slice(ctx.indexOf('await Promise.all(['), ctx.indexOf('setFeatures(featuresData)'))
    expect(block).toContain(".from('tenants')")
    expect(block).toContain(".from('tenant_features')")
    expect(block).toContain('companyForViewer()')
  })

  it('does not wait for the profile before asking for the company, and asks once per person', () => {
    expect(ctx).toContain('startedForUserId.current === user.id')
    expect(ctx.indexOf('if (user) {')).toBeLessThan(ctx.indexOf('if (authLoading) {'))
  })

  it('the bell shows the server\'s unread count and does not ask from a hidden tab', () => {
    expect(bell).toContain('data.unreadCount')
    expect(bell).toContain("document.visibilityState === 'visible'")
  })
})
