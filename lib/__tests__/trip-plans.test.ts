import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  cleanDay, cleanDays, dayDates, dayFromBlock, daysFromParsed, planCities, planMatches, planQuoteStart, planText,
  readPatch, savedCopy, savedPlanScore, shortDate, suggestedName, MAX_PLAN_DAYS, type PlanDay,
} from '@/lib/trip-plans/core'

const day = (p: Partial<PlanDay>): PlanDay => ({ ...cleanDay({}), ...p })

const trip: PlanDay[] = [
  day({ title: 'Arrival in Cairo', city: 'Cairo', travel: 'Airport pick-up' }),
  day({ title: 'Giza Pyramids', city: 'Cairo', sights: ['Pyramids of Giza', 'Sphinx'], meals: { breakfast: true, lunch: true, dinner: false } }),
  day({ title: 'Fly to Aswan', city: 'Aswan', travel: 'Flight Cairo to Aswan', overnight: 'Aswan' }),
  day({ title: 'Luxor', city: 'Luxor', overnight: 'Luxor' }),
  day({ title: 'Departure', city: 'Luxor', travel: 'Airport drop-off' }),
]

describe('cleaning a plan', () => {
  it('a day always has every field, trimmed, sights once each', () => {
    expect(cleanDay({ title: '  Giza ', sights: ['Sphinx', ' Sphinx', '', 3], meals: { lunch: true, dinner: 'yes' }, block_code: '' }))
      .toEqual({ title: 'Giza', city: '', overnight: '', description: '', sights: ['Sphinx'], meals: { breakfast: false, lunch: true, dinner: false }, travel: '', block_code: null })
  })
  it('at most 60 days', () => {
    expect(cleanDays(Array.from({ length: 70 }, () => ({}))).length).toBe(MAX_PLAN_DAYS)
    expect(readPatch({ days: Array.from({ length: 61 }, () => ({})) }).error).toMatch(/up to 60/)
  })
  it('reads only what was sent, and refuses bad values', () => {
    expect(readPatch({ name: ' Egypt ' }).patch).toEqual({ name: 'Egypt' })
    expect(readPatch({ start_date: '2026-12-26' }).patch.start_date).toBe('2026-12-26')
    expect(readPatch({ start_date: '' }).patch.start_date).toBeNull()
    expect(readPatch({ start_date: '26/12' }).error).toBeTruthy()
    expect(readPatch({ adults: 2.5 }).error).toBeTruthy()
    expect(readPatch({ client_id: 'nope' }).error).toBeTruthy()
    expect(readPatch({ days: 'x' }).error).toBeTruthy()
  })
  it('children keep unknown ages, and ages over 17 become unknown', () => {
    expect(readPatch({ child_ages: [17, null, 30, '5'] }).patch.child_ages).toEqual([17, null, null, 5])
  })
})

describe('dates and names', () => {
  it('each day gets its date from the arrival date', () => {
    expect(dayDates('2026-12-26', 3)).toEqual(['2026-12-26', '2026-12-27', '2026-12-28'])
    expect(dayDates(null, 2)).toEqual([null, null])
    expect(shortDate('2026-12-26')).toBe('Sat 26 Dec 2026')
  })
  it('cities in order, once each; a name from them', () => {
    expect(planCities(trip)).toEqual(['Cairo', 'Aswan', 'Luxor'])
    expect(suggestedName(trip)).toBe('Cairo, Aswan and Luxor, 5 days')
    expect(suggestedName([day({ city: 'Siwa' })])).toBe('Siwa, 1 day')
  })
})

describe('Price this plan', () => {
  it('opens the grid like "Quote this tour": client, date, everyone, the days in words', () => {
    const start = planQuoteStart({ id: 'p1', name: '', client_id: 'c1', start_date: '2026-12-26', adults: 2, child_ages: [17], days: trip })
    expect(start).toMatchObject({ planId: 'p1', clientId: 'c1', startDate: '2026-12-26', pax: 3, childAges: [17], tour: null, tourTitle: 'Cairo, Aswan and Luxor, 5 days' })
    expect(start.days).toHaveLength(5)
    expect(start.days[1]).toEqual({ dayNumber: 2, title: 'Giza Pyramids', city: 'Cairo', description: 'Visits: Pyramids of Giza, Sphinx. Meals: breakfast, lunch.' })
    expect(start.days[2].description).toBe('Flight Cairo to Aswan.')
  })
  it('carries the name typed on the plan, client or not, so the saved trip has it', () => {
    const base = { id: 'p1', name: '', start_date: null, adults: 2, child_ages: [], days: trip }
    expect(planQuoteStart({ ...base, client_id: null, client_name: '  Sara Ali ' })).toMatchObject({ clientId: null, clientName: 'Sara Ali' })
    expect(planQuoteStart({ ...base, client_id: 'c1', client_name: 'Sara Ali' })).toMatchObject({ clientId: 'c1', clientName: 'Sara Ali' })
    expect(planQuoteStart({ ...base, client_id: null, client_name: null }).clientName).toBeNull()
    expect(planQuoteStart({ ...base, client_id: null }).clientName).toBeNull()
  })
  it('a plan saves a typed name with no client behind it', () => {
    expect(readPatch({ client_id: null, client_name: ' Sara Ali ' }).patch).toEqual({ client_id: null, client_name: 'Sara Ali' })
  })
})

describe('saved plans', () => {
  it('a saved copy keeps the days and level, never the customer or dates', () => {
    const copy = savedCopy({ name: '', hotel_level: 'deluxe', days: trip, notes: 'n' })
    expect(copy).toMatchObject({ kind: 'saved', name: 'Cairo, Aswan and Luxor, 5 days', hotel_level: 'deluxe', notes: 'n', source: 'saved' })
    expect(Object.keys(copy)).not.toContain('client_id')
    expect(Object.keys(copy)).not.toContain('start_date')
  })
  it('fit: same cities count most, then a similar length', () => {
    const want = { cities: ['Cairo', 'Aswan', 'Luxor'], days: 5 }
    const same = savedPlanScore(trip, want)
    const longer = savedPlanScore([...trip, ...trip], want)
    const other = savedPlanScore([day({ city: 'Hurghada' })], want)
    expect(same).toBe(1)
    expect(longer).toBeLessThan(same)
    expect(other).toBe(0)
  })
  it('search by name, city or "5 days"', () => {
    const p = { name: 'Classic Egypt', days: trip }
    expect(planMatches(p, 'aswan')).toBe(true)
    expect(planMatches(p, '5 days')).toBe(true)
    expect(planMatches(p, 'classic luxor')).toBe(true)
    expect(planMatches(p, 'siwa')).toBe(false)
  })
})

describe('where days come from', () => {
  it('a day block: its name, city, sights, meals, and where it sleeps when it moves', () => {
    expect(dayFromBlock({
      code: 'ASW-ABS', name: 'Abu Simbel, back to Aswan', city: 'Abu Simbel', to_city: 'Aswan', night: 'move', night_place: null,
      attractions: ['Abu Simbel temples'], meals: { breakfast: { included: true }, lunch: { included: false } }, description: 'Early start.',
    })).toEqual({
      title: 'Abu Simbel, back to Aswan', city: 'Abu Simbel', overnight: 'Aswan', description: 'Early start.', sights: ['Abu Simbel temples'],
      meals: { breakfast: true, lunch: false, dinner: false }, travel: '', block_code: 'ASW-ABS',
    })
  })
  it('the AI reading: sights from entrance lines, meals, travel; no prices anywhere', () => {
    const [d] = daysFromParsed([{
      dayNumber: 1, title: 'Arrival', city: 'Cairo', description: 'Land at 4 am.',
      services: [
        { text: 'Airport transfer from Cairo Airport to hotel' },
        { text: 'Entrance to the Egyptian Museum' },
        { text: 'Lunch at a local restaurant' },
        { text: 'Full-day sightseeing transport in Cairo' },
        { text: 'Water (1 bottle per person)' },
      ],
    }])
    expect(d.sights).toEqual(['Egyptian Museum'])
    expect(d.meals).toEqual({ breakfast: false, lunch: true, dinner: false })
    expect(d.travel).toBe('Airport transfer from Cairo Airport to hotel')
  })
})

describe('the plan as text', () => {
  it('days with dates, sights, meals and the night; no price', () => {
    const t = planText({ name: 'Egypt', start_date: '2026-12-26', hotel_level_label: '4-star', days: trip.slice(0, 2) })
    expect(t).toContain('*Egypt*')
    expect(t).toContain('Hotels: 4-star')
    expect(t).toContain('*Day 1 (Sat 26 Dec 2026): Arrival in Cairo*')
    expect(t).toContain('Visits: Pyramids of Giza, Sphinx')
    expect(t).toContain('Night in Cairo')
    expect(t).not.toMatch(/price|cost|total/i)
  })
})

describe('wiring', () => {
  const read = (p: string) => readFileSync(p, 'utf8')
  it('Plan first or price now: Parse on an email, the ⋮ menu on a WhatsApp chat', () => {
    expect(read('app/inbox/_views/EmailView.tsx')).toContain('<ParseChoice')
    expect(read('app/inbox/_views/WhatsAppView.tsx')).toContain('<ChatMenu')
    for (const f of ['app/inbox/_views/WhatsAppView.tsx', 'app/inbox/_views/EmailView.tsx']) expect(read(f)).toContain("'/trip-plans/new'")
    const menu = read('components/whatsapp/ChatMenu.tsx')
    expect(menu).toContain("onQuote('price')")
    expect(menu).toContain("onQuote('plan')")
  })
  it('the grid opens ?plan= and links the saved trip back to the plan', () => {
    const grid = read('app/pricing-grid/page.tsx')
    expect(grid).toContain("searchParams?.get('plan')")
    expect(grid).toContain('/api/trip-plans/${fromPlan}/priced')
  })
  it('writes are for staff, with the tenant from the session', () => {
    const server = read('lib/trip-plans/server.ts')
    expect(server).toContain("roleDenied(auth.role, 'staff')")
    for (const f of ['app/api/trip-plans/route.ts', 'app/api/trip-plans/[id]/route.ts', 'app/api/trip-plans/[id]/save-copy/route.ts', 'app/api/trip-plans/[id]/priced/route.ts']) {
      expect(read(f)).toMatch(/gate\(true\)/)
      expect(read(f)).toContain('g.tenantId')
    }
  })
  it('the table keeps browser writes out', () => {
    const sql = read('supabase/migrations/527_trip_plans.sql')
    expect(sql).toContain('REVOKE INSERT, UPDATE, DELETE ON public.trip_plans FROM authenticated')
    expect(sql).toContain('REVOKE ALL ON public.trip_plans FROM anon')
    expect(sql).toContain('trip_plans_saved_bare')
  })
})
