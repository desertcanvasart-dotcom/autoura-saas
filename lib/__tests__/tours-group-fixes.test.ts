// The Tours group checked against its docs: what the check found broken.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import Papa from 'papaparse'
import { describe, it, expect } from 'vitest'
import { parseDaysCsv, serializeDaysCsv } from '@/lib/tours/itinerary-csv'
import { parseTemplatesCsv } from '@/lib/tours/template-csv'
import { parseVariationEdit } from '@/lib/tours/variation-edit'

const papa = (csv: string) => {
  const p = Papa.parse<Record<string, string>>(csv, { header: true, skipEmptyLines: true, transformHeader: h => h.trim() })
  return { data: p.data, errors: p.errors.map(e => ({ message: e.message })) }
}
const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8')

const day = (n: number, city: string) => ({
  day: n, city, accommodation_type: n === 3 ? 'none' : 'hotel',
  meals: { breakfast: 'included', lunch: 'none', dinner: 'none' },
  attractions: [`Site ${n}`],
  services: { airport_arrival: false, airport_departure: false, hotel_checkin: false, hotel_checkout: false, guide_required: true },
})
const threeDays = [{ template_code: 'CAI-3', itinerary: [day(1, 'Cairo'), day(2, 'Cairo'), day(3, 'Cairo')] }]

/** The days sheet with one cell of one day changed. */
function withCell(dayNo: number, label: string, value: string): string {
  const parsed = Papa.parse<Record<string, string>>(serializeDaysCsv(threeDays), { header: true, skipEmptyLines: true })
  const row = parsed.data.find(r => r.Day === String(dayNo))!
  row[label] = value
  return Papa.unparse(parsed.data)
}

describe('Import Days never writes a tour with a refused day', () => {
  it('a refused LAST day refuses the whole tour (it used to pass 1..2 and delete day 3)', () => {
    const { byTemplate, refused } = parseDaysCsv(withCell(3, 'Dinner', ''), papa)
    expect(byTemplate.has('CAI-3')).toBe(false)
    expect(refused.map(r => r.reason).join('\n')).toMatch(/Dinner is not stated/)
    expect(refused.map(r => r.reason).join('\n')).toMatch(/"CAI-3": not imported — one of its days was refused/)
  })

  it('a clean sheet still imports all three days', () => {
    const { byTemplate, refused } = parseDaysCsv(serializeDaysCsv(threeDays), papa)
    expect(refused).toEqual([])
    expect(byTemplate.get('CAI-3')).toHaveLength(3)
  })

  it('a typo in a yes/no column is refused, not read as false', () => {
    const { byTemplate, refused } = parseDaysCsv(withCell(2, 'Guide', 'ture'), papa)
    expect(byTemplate.has('CAI-3')).toBe(false)
    expect(refused[0].reason).toMatch(/Guide "ture" — a yes\/no column takes true or false/)
  })

  it('yes / no / 1 / 0 are still read', () => {
    const { byTemplate } = parseDaysCsv(withCell(2, 'Airport Arrival', 'no'), papa)
    expect(byTemplate.get('CAI-3')![1]).toMatchObject({ services: { airport_arrival: false } })
  })
})

describe('the tour sheet refuses cells it cannot hold', () => {
  it('a yes/no typo is refused rather than switching the tour off', () => {
    const { records, refused } = parseTemplatesCsv('Code,Name,Type,Duration Days,Active\nX-1,Foo,day_tour,1,ture\n', papa)
    expect(records).toEqual([])
    expect(refused[0].reason).toContain('Active "ture" is not true or false')
  })

  it('a non-number is refused rather than stored as nothing; 2.5 days is refused', () => {
    const { records, refused } = parseTemplatesCsv(
      'Code,Name,Type,Duration Days,Duration Nights\nX-1,Foo,day_tour,1,two\nX-2,Bar,day_tour,2.5,\n', papa)
    expect(records).toEqual([])
    expect(refused[0].reason).toContain('Duration Nights "two" is not a whole number')
    expect(refused[1].reason).toContain('Duration Days "2.5" is not a whole number')
  })

  it('inactive / false still switch a tour off', () => {
    const { records } = parseTemplatesCsv('Code,Name,Type,Duration Days,Active\nX-1,Foo,day_tour,1,inactive\n', papa)
    expect(records[0]).toMatchObject({ is_active: false })
  })
})

describe('who may change the catalogue', () => {
  const gated: Array<[string, string[]]> = [
    ['app/api/tours/templates/route.ts', ['POST']],
    ['app/api/tours/templates/[id]/route.ts', ['PUT', 'DELETE']],
    ['app/api/tours/variations/route.ts', ['POST']],
    ['app/api/tours/variations/[id]/services/route.ts', ['POST', 'PATCH', 'DELETE']],
    ['app/api/tours/bulk/import/route.ts', ['POST']],
    ['app/api/tours/bulk/import-days/route.ts', ['POST']],
  ]
  it.each(gated)('%s: every write checks the manage role (RLS checks only the tenant)', (file, methods) => {
    const src = read(file)
    for (const m of methods) {
      const body = src.slice(src.indexOf(`export async function ${m}(`)).split(/\nexport async function /)[0]
      expect(body, `${m} in ${file}`).toContain("roleDenied(authResult.role, 'manage')")
    }
  })

  it('the Tour Manager page is managers and admins, as the sidebar shows it', () => {
    expect(read('middleware.ts')).toContain("'/tours/manage': ['admin', 'manager']")
  })
})

// ---------------------------------------------------------------------------
// Second round: the four items left open in the first.
// ---------------------------------------------------------------------------
describe('variations can be edited and deleted', () => {
  it('checks what an edit may change; the tier is not one of them', () => {
    expect(parseVariationEdit({ variation_name: ' X ', group_type: 'shared', min_pax: 2, max_pax: 8, is_active: false, tier: 'luxury' }))
      .toEqual({ update: { variation_name: 'X', group_type: 'shared', min_pax: 2, max_pax: 8, is_active: false } })
    expect(parseVariationEdit({ min_pax: 9, max_pax: 2 })).toEqual({ error: 'Minimum travellers cannot be more than the maximum' })
    expect(parseVariationEdit({ group_type: 'vip' })).toEqual({ error: 'Group type is private or shared' })
    expect(parseVariationEdit({ variation_name: '' })).toEqual({ error: 'The variation needs a name' })
    expect(parseVariationEdit({ tier: 'luxury' })).toEqual({ error: 'Nothing to save' })
  })

  it('the route edits and deletes as a manager, and asks before deleting one in use', () => {
    const src = read('app/api/tours/variations/[id]/route.ts')
    for (const m of ['PATCH', 'DELETE']) {
      const body = src.slice(src.indexOf(`export async function ${m}(`)).split(/\nexport async function /)[0]
      expect(body).toContain("roleDenied(authResult.role, 'manage')")
    }
    expect(src).toContain("searchParams.get('confirm_in_use') === '1'")
    expect(read('app/tours/manage/TourManagerContent.tsx')).toContain('function EditVariationModal(')
  })
})

describe('a Quote Builder re-save leaves the Tour Manager\'s fields alone', () => {
  it('updates only the days, length and cities; name, type and Active only on create', () => {
    const src = read('app/api/b2b/create-template-from-itinerary/route.ts')
    const update = src.slice(src.indexOf('const structureFields = {'), src.indexOf('const { data: existingTemplate }'))
    expect(update).toContain('itinerary: templateItinerary')
    expect(update).not.toMatch(/template_name|tour_type|is_active|short_description/)
    expect(src).toContain(".update(structureFields)")
    expect(src).toContain(".eq('tier', tier)")
  })
})
