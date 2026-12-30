import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { TRIP_PICKER_COLUMNS, TRIP_PICKER_SELECT, TRIP_PICKER_URL } from '@/lib/itineraries/picker'

// ============================================
// The "pick a trip" list stays light
// ============================================
// Seven screens downloaded every column of every trip, plus every service
// line of every trip, to fill a dropdown (measured on the live site on
// 2026-12-30: one second, and the largest answer of any page). They now ask
// for ?view=picker. These checks keep a screen from asking for a field the
// light list does not carry, and keep the light branch from growing heavy.

const SCREENS = [
  'app/invoices/invoices-content.tsx',
  'app/expenses/page.tsx',
  'app/commissions/page.tsx',
  'app/tasks/_views/TasksView.tsx',
  'app/departures/_views/CapacityView.tsx',
  'app/payments/new/page.tsx',
  'app/payments/record/page.tsx',
]

describe('trip picker', () => {
  it('asks for exactly the listed columns', () => {
    expect(TRIP_PICKER_SELECT).toBe(TRIP_PICKER_COLUMNS.join(', '))
    expect(TRIP_PICKER_URL).toBe('/api/itineraries?view=picker')
  })

  it('every column exists on the trips table', () => {
    const types = readFileSync('types/database.types.ts', 'utf8')
    const table = types.slice(types.indexOf('      itineraries: {'))
    const row = table.slice(0, table.indexOf('Insert: {'))
    for (const col of TRIP_PICKER_COLUMNS) expect(row, col).toMatch(new RegExp(`\\n\\s+${col}: `))
  })

  it.each(SCREENS)('%s loads its trips from the light list', file => {
    const src = readFileSync(file, 'utf8')
    expect(src).toContain('fetch(TRIP_PICKER_URL)')
    expect(src).not.toMatch(/fetch\(['"`]\/api\/itineraries['"`]\)/)
  })

  it.each(SCREENS)('%s reads only fields the light list carries', file => {
    const src = readFileSync(file, 'utf8')
    const body = /\ninterface Itinerary \{\n([\s\S]*?)\n\}/.exec(src)?.[1]
    expect(body, 'the screen declares what it reads from a trip').toBeTruthy()
    const fields = [...body!.matchAll(/^\s+(\w+)\??:/gm)].map(m => m[1])
    expect(fields.length).toBeGreaterThan(0)
    for (const f of fields) expect(TRIP_PICKER_COLUMNS as readonly string[], `${file}: ${f}`).toContain(f)
  })

  it('the light branch reads no service lines and answers before the full list is read', () => {
    const route = readFileSync('app/api/itineraries/route.ts', 'utf8')
    const start = route.indexOf("get('view') === 'picker'")
    const end = route.indexOf('// Every itinerary: the list, calendar')
    expect(start).toBeGreaterThan(0)
    expect(end).toBeGreaterThan(start)
    const branch = route.slice(start, end)
    expect(branch).toContain('TRIP_PICKER_SELECT')
    expect(branch).not.toContain('itinerary_services')
    expect(branch).not.toContain("select('*')")
    // A viewer still gets only the viewer's columns.
    expect(branch).toContain('only(r, VIEWER_TRIP_FIELDS)')
    expect(branch).toContain("eq('tenant_id', auth.tenant_id)")
  })

  it('the expenses page does not fetch the trips again on every filter change', () => {
    const src = readFileSync('app/expenses/page.tsx', 'utf8')
    expect(src).not.toMatch(/fetchExpenses\(\)\n\s+fetchItineraries\(\)/)
  })
})
