// An itinerary is translated, approved and shown in its customer's own language.
// All three once said Spanish whatever the customer's language was.

import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { CONTRACT_LANGUAGES } from '@/lib/customer-language/contract-words'

const h = vi.hoisted(() => ({ language: 'fr', drafted: [] as unknown[], approved: [] as unknown[] }))

const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { id: 'i1', client_id: 'c1' }, error: null }) }
const db = { from: () => q }
vi.mock('@/lib/trip-plans/server', async orig => ({ ...(await orig<object>()), gate: async () => ({ ok: true, supabase: db, db, tenantId: 't1', userId: 'u1' }) }))
vi.mock('@/lib/ai-guard', () => ({ aiBudgetDenied: async () => null }))
vi.mock('@/lib/itineraries/language', () => ({
  itineraryLanguage: async () => ({ language: h.language, items: [{ source: 'Day at leisure', status: 'missing', text: null }], ready: false, wording: null }),
}))
vi.mock('@/lib/customer-language/translations', () => ({
  draftMissing: async (_: unknown, input: { language: string }) => { h.drafted.push(input.language) },
  approveTranslations: async (_: unknown, input: { language: string }) => { h.approved.push(input.language); return { refused: [] } },
}))

import { PATCH, POST } from '@/app/api/itineraries/[id]/language/route'

const ctx = { params: Promise.resolve({ id: 'i1' }) }
const ask = (method: string, body: unknown) => new NextRequest('http://localhost/api/itineraries/i1/language', { method, body: JSON.stringify(body) })
const translated = CONTRACT_LANGUAGES.map(l => l.code).filter(c => c !== 'en')

describe('translating an itinerary', () => {
  beforeEach(() => { h.drafted = []; h.approved = [] })

  it.each(translated)('drafts and approves in the trip’s own language: %s', async language => {
    h.language = language
    expect((await POST(ask('POST', {}), ctx)).status).toBe(200)
    expect((await PATCH(ask('PATCH', { items: [{ source: 'Day at leisure', text: 'x' }] }), ctx)).status).toBe(200)
    expect(h.drafted).toEqual([language])
    expect(h.approved).toEqual([language])
  })

  it('names no single language on the share page', () => {
    expect(readFileSync('app/share/[token]/page.tsx', 'utf8')).not.toMatch(/'(es|fr|ja)'|TRIP_WORDS\.\w/)
  })
})
