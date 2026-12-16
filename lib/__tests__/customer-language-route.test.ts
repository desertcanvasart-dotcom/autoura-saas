import { beforeEach, describe, expect, it, vi } from 'vitest'

// PATCH /api/quotes/b2c/[id]/language — approving a list the quote has moved on from.
const state = vi.hoisted(() => ({ sources: [] as string[], approved: [] as string[] }))
const ID = '11111111-1111-4111-8111-111111111111'

vi.mock('@/lib/supabase-server', () => {
  const q: Record<string, unknown> = {}
  for (const m of ['select', 'eq']) q[m] = () => q
  q.maybeSingle = async () => ({ data: { id: ID, customer_language: 'es', clients: null }, error: null })
  return {
    requireAuth: async () => ({ error: null, role: 'admin', tenant_id: 't', user: { id: 'u' }, supabase: { from: () => q } }),
    createAdminClient: () => ({}),
  }
})
vi.mock('@/lib/customer-language/quote-sources', () => ({ quoteSources: async () => state.sources }))
vi.mock('@/lib/customer-language/translations', () => ({
  allApproved: (items: Array<{ status: string }>) => items.every(i => i.status === 'approved'),
  approveTranslations: async (_db: unknown, input: { items: Array<{ source: string }> }) => {
    state.approved.push(...input.items.map(i => i.source))
    return { approved: input.items.length, refused: [] }
  },
  draftMissing: vi.fn(),
  translationItems: async (_db: unknown, _t: string, _l: string, sources: string[]) =>
    sources.map(source => ({ source, text: null, problem: null, status: state.approved.includes(source) ? 'approved' : 'missing' })),
}))

const approve = async (sources: string[]) => {
  const { PATCH } = await import('@/app/api/quotes/b2c/[id]/language/route')
  const request = new Request('http://localhost/x', { method: 'PATCH', body: JSON.stringify({ items: sources.map(source => ({ source, text: `ES:${source}` })) }) })
  const res = await PATCH(request as never, { params: Promise.resolve({ id: ID }) })
  return { status: res.status, body: await res.json() }
}

describe('approving after the story changed', () => {
  beforeEach(() => { state.sources = ['Trip', 'New story']; state.approved = [] })

  it('approves what is still on the quote, counts what is not, and is not ready', async () => {
    const { status, body } = await approve(['Trip', 'Old day text'])
    expect(status).toBe(200)
    expect(state.approved).toEqual(['Trip'])
    expect(body).toMatchObject({ outdated: 1, ready: false })
    expect(body.items).toContainEqual(expect.objectContaining({ source: 'New story', status: 'missing' }))
  })
  it('gives the current text back when nothing sent is on the quote any more', async () => {
    const { status, body } = await approve(['Old day text'])
    expect(status).toBe(200)
    expect(body).toMatchObject({ outdated: 1, ready: false })
    expect(state.approved).toEqual([])
  })
  it('is complete when the list is current', async () => {
    expect((await approve(['Trip', 'New story'])).body).toMatchObject({ outdated: 0, ready: true })
  })
  it('refuses an empty list', async () => {
    expect((await approve([])).status).toBe(400)
  })
})
