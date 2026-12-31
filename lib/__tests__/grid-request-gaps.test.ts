import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { aboardDays, hotelGapNotes, inCatalog } from '@/lib/pricing/hotel-gaps'
import { gridDaySights, sightName } from '@/lib/itineraries/grid-day-sights'
import { isPhotoMessage, photoLine, photoRead, withPhotoText } from '@/lib/whatsapp/photo-text'
import type { CheckedItem } from '@/lib/requests/checklist'

// ITN-S-2026-9303 (2026-12-09): the St Regis nights were left empty without a
// word, no day kept its sights, and the customer's three screenshots reached
// the parse as "[Photo]".

const catalog = ['Marriott Mena House', 'Pyramids Park Resort Cairo', 'Steigenberger Tahrir']
const days = (beds: boolean[]) => beds.map((hasBed, i) => ({ dayNumber: i + 1, hasBed }))

describe('nights without a bed are said', () => {
  it('a hotel the customer names that is not in the rates', () => {
    const notes = hotelGapNotes({ named: [{ name: 'St Regis', nights: [3, 2] }], ownHotels: false, sellsHotels: true, packageName: 'Land package', catalog, days: days([true, false, false, false]) })
    expect(notes).toHaveLength(1)
    expect(notes[0]).toMatch(/St Regis for nights 2, 3, which is not in Rates › Hotels/)
    expect(notes[0]).toMatch(/choose Tours only/)
  })

  it('a named hotel that is in the rates says nothing', () => {
    expect(inCatalog('the Marriott Mena', catalog)).toBe(true)
    expect(inCatalog('Mena House', catalog)).toBe(true)
    expect(inCatalog('St. Regis Cairo', catalog)).toBe(false)
    expect(hotelGapNotes({ named: [{ name: 'Marriott Mena House', nights: [1] }], ownHotels: false, sellsHotels: true, packageName: 'Land package', catalog, days: days([true, true]) })).toEqual([])
  })

  it('a customer with their own hotels on a package that sells them', () => {
    const notes = hotelGapNotes({ named: [], ownHotels: true, sellsHotels: true, packageName: 'Land package', catalog, days: days([true, true]) })
    expect(notes[0]).toMatch(/book their own hotels.*choose Tours only/)
  })

  it('an empty night no hotel name explains', () => {
    const notes = hotelGapNotes({ named: [], ownHotels: false, sellsHotels: true, packageName: 'Land package', catalog, days: days([true, false, true]) })
    expect(notes).toEqual(['No hotel is picked for night 2. Pick one on that day, or choose a package without hotels.'])
  })

  it('the last day needs no bed', () => {
    expect(hotelGapNotes({ named: [], ownHotels: false, sellsHotels: true, packageName: 'Land package', catalog, days: days([true, false]) })).toEqual([])
  })

  it('Tours only: nothing to say, the nights are the customer’s', () => {
    expect(hotelGapNotes({ named: [{ name: 'St Regis', nights: [2] }], ownHotels: true, sellsHotels: false, packageName: 'Tours only', catalog, days: days([false, false, false]) })).toEqual([])
  })

  it('the parser asks for and uses it', () => {
    const src = readFileSync('app/api/pricing-grid/parse/route.ts', 'utf8')
    expect(src).toMatch(/"hotelsNamed": \[/)
    expect(src).toMatch(/"ownHotels":/)
    expect(src).toMatch(/notes\.push\(\.\.\.hotelGapNotes\(/)
  })
})

describe('a grid day keeps its sights', () => {
  const stop = (day: number, label: string, status: CheckedItem['status']): CheckedItem => ({ kind: 'stop', label, quote: null, day, names: [], status })

  it('the tickets, then the stops asked for that day, without repeats', () => {
    const request = [stop(3, 'Markets', 'included'), stop(3, 'Special museums', 'open'), stop(2, 'Sphinx', 'included'), stop(3, 'Egyptian Museum', 'priced')]
    expect(gridDaySights(3, ['Egyptian Museum (EU)', 'Khan El Khalili', 'Salah Eldin Citadel'], request))
      .toEqual(['Egyptian Museum', 'Khan El Khalili', 'Salah Eldin Citadel', 'Markets'])
  })

  it('a ticket name loses its detail', () => {
    expect(sightName('[pricing-grid:entrance_fees] Giza Plateau (non-EU adult)')).toBe('Giza Plateau')
  })

  it('the save writes them, and the database function stores them', () => {
    expect(readFileSync('app/api/pricing-grid/save/route.ts', 'utf8')).toMatch(/attractions: gridDaySights\(/)
    const sql = readFileSync('supabase/migrations/521_grid_day_sights.sql', 'utf8')
    expect(sql).toMatch(/dinner_included,\s*attractions\s*\) VALUES/)
    expect(sql).toMatch(/jsonb_array_elements_text/)
  })
})

describe('a customer photo reaches the parse', () => {
  it('a read photo is written into the chat', () => {
    const meta = withPhotoText({ other: 1 }, { status: 'done', text: 'Saturday:\n Pyramids, Sphinx, camel ride' })
    expect(meta.other).toBe(1)
    expect(photoLine(meta)).toBe('[Photo: Saturday: Pyramids, Sphinx, camel ride]')
    expect(photoRead(meta)).toBe(true)
  })

  it('an unread or failed photo stays "[Photo]", and a failed one is read again', () => {
    expect(photoLine(null)).toBe('[Photo]')
    const failed = withPhotoText(null, { status: 'failed', error: 'x' })
    expect(photoLine(failed)).toBe('[Photo]')
    expect(photoRead(failed)).toBe(false)
  })

  it('only images are read', () => {
    expect(isPhotoMessage({ media_type: 'image/jpeg', media_storage_path: 'inbound/x.jpg' })).toBe(true)
    expect(isPhotoMessage({ media_type: 'audio/ogg', media_storage_path: 'inbound/x.ogg' })).toBe(false)
    expect(isPhotoMessage({ media_type: 'image/jpeg' })).toBe(false)
  })

  it('pricing from a chat reads the photos first, and the route checks the caller', () => {
    const view = readFileSync('app/inbox/_views/WhatsAppView.tsx', 'utf8')
    expect(view).toMatch(/\/read-photos`, \{ method: 'POST' \}/)
    expect(view).not.toMatch(/messageWords\(m\) \|\| \(hasMedia\(m\) \? `\[\$\{mediaLabel/)
    const route = readFileSync('app/api/whatsapp/conversations/[id]/read-photos/route.ts', 'utf8')
    expect(route.indexOf('requireAuth()')).toBeLessThan(route.indexOf("from('whatsapp_messages')"))
    expect(route).toMatch(/roleDenied\(auth\.role, 'staff'\)/)
    expect(route).toMatch(/aiBudgetDenied/)
  })
})

describe('nights aboard are not empty nights (ITN-S-2026-4295)', () => {
  it('the cruise nights after boarding need no hotel; a real gap is still said', () => {
    const days = [
      { dayNumber: 1, hasBed: true, city: 'Cairo' },
      { dayNumber: 2, hasBed: true, city: 'Cairo' },
      { dayNumber: 3, hasBed: true, hasCruise: true, city: 'Aswan' },
      { dayNumber: 4, hasBed: false, city: 'Kom Ombo' },
      { dayNumber: 5, hasBed: false, city: 'Edfu' },
      { dayNumber: 6, hasBed: true, city: 'Luxor' },
      { dayNumber: 7, hasBed: false, city: 'Cairo' },
    ]
    expect([...aboardDays(days)]).toEqual([4, 5])
    expect(hotelGapNotes({ named: [], ownHotels: false, sellsHotels: true, packageName: 'Cruise + Land', catalog: [], days })).toEqual([])
    const gap = days.map(d => d.dayNumber === 6 ? { ...d, hasBed: false, city: 'Cairo' } : d)
    expect(hotelGapNotes({ named: [], ownHotels: false, sellsHotels: true, packageName: 'Cruise + Land', catalog: [], days: gap }).join(' ')).toMatch(/night 6/)
  })
  it('a day titled as a cruise day is aboard', () => {
    expect([...aboardDays([{ dayNumber: 2, hasBed: false, title: 'Cruise day: Kom Ombo', city: '' }])]).toEqual([2])
  })
})
