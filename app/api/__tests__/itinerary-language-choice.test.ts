// Every language the itinerary's chooser offers can be saved.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({ saved: [] as unknown[] }))

const db = {
  from: (table: string) => {
    const q = {
      select: () => q, eq: () => q, order: () => q, limit: () => q,
      maybeSingle: async () => ({ data: table === 'itineraries' ? { id: 'i1', client_id: 'c1' } : null, error: null }),
      update: (row: unknown) => { h.saved.push(row); return q },
      then: (done: (v: { error: null }) => void) => done({ error: null }),
    }
    return q
  },
}
vi.mock('@/lib/trip-plans/server', async orig => ({ ...(await orig<object>()), gate: async () => ({ ok: true, supabase: db, db, tenantId: 't1' }) }))
vi.mock('@/lib/itineraries/language', () => ({ itineraryLanguage: async () => ({ language: 'en', items: [], ready: true, wording: null }) }))

import { GET, PUT } from '@/app/api/itineraries/[id]/language/route'

const ctx = { params: Promise.resolve({ id: 'i1' }) }
const url = 'http://localhost/api/itineraries/i1/language'
const choose = (language: string) => PUT(new NextRequest(url, { method: 'PUT', body: JSON.stringify({ language }) }), ctx)

describe('the itinerary’s language', () => {
  beforeEach(() => { h.saved = [] })

  it('saves each language it offers', async () => {
    const { languages } = await (await GET(new NextRequest(url), ctx)).json() as { languages: Array<{ code: string; name: string }> }
    expect(languages.map(l => l.code)).toContain('fr')
    for (const l of languages) expect((await choose(l.code)).status, l.code).toBe(200)
    expect(h.saved).toEqual(languages.map(l => ({ preferred_language: l.name })))
  })

  it('refuses any other', async () => {
    expect((await choose('xx')).status).toBe(400)
    expect(h.saved).toEqual([])
  })
})
