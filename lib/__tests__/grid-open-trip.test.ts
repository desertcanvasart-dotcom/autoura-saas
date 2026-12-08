import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fetchTrip } from '@/app/pricing-grid/lib/fetch-trip'

// Live 2026-12-08: while a trip opened, the Quote Builder held its customer over
// the previous trip's days, and Save would have stored those.

const answer = (body: unknown, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
const server = (trip: () => Response, days: () => Response) =>
  (async (url: string) => (url.includes('/days') ? days() : trip())) as unknown as typeof fetch
const ok = (data: unknown) => () => answer({ success: true, data })

describe('fetchTrip: the trip and its days, or nothing', () => {
  it('gives both; a trip with no days has none, not the last trip\'s', async () => {
    expect(await fetchTrip('a', server(ok({ id: 'a' }), ok([{ day_number: 1 }])))).toEqual({ trip: { id: 'a' }, days: [{ day_number: 1 }] })
    expect((await fetchTrip('a', server(ok({ id: 'a' }), ok([])))).days).toEqual([])
  })

  it.each([
    ['the days fail', server(ok({ id: 'a' }), () => answer({ success: false }, 500))],
    ['the days are an error page', server(ok({ id: 'a' }), () => answer('<html>', 502))],
    ['the days are not a list', server(ok({ id: 'a' }), ok({}))],
    ['the trip is not found', server(() => answer({ success: false }, 404), ok([]))],
  ])('throws when %s', async (_name, fetcher) => {
    await expect(fetchTrip('a', fetcher)).rejects.toThrow()
  })
})

describe('the page', () => {
  const page = readFileSync('app/pricing-grid/page.tsx', 'utf8')
  const load = page.slice(page.indexOf('const handleLoadItinerary ='), page.indexOf('// Auto-load an itinerary'))

  it('waits for nothing between the trip\'s details and its days', () => {
    const changes = load.slice(load.indexOf('setParseNotes([])'), load.indexOf('return true'))
    expect(changes).toContain('setConfig(')
    expect(changes).toContain('setDays(')
    expect(changes).not.toContain('await')
    expect(load.slice(0, load.indexOf('setParseNotes([])'))).not.toMatch(/setConfig\(|setDays\(/)
  })

  it('opening and saving wait for each other', () => {
    expect(load).toContain('if (savingRef.current)')
    const save = page.slice(page.indexOf('const handleSave ='), page.indexOf("fetch('/api/pricing-grid/save'"))
    expect(save).toContain('if (openingRef.current || savingRef.current) return')
    expect(page).toContain('isBusy={isOpening || isSaving}')
  })
})
