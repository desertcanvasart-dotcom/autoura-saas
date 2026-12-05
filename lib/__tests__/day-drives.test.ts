import { describe, it, expect } from 'vitest'
import { dayDrives, longDriveMessage, documentDriveLine, aboutDriveTime, ticketLine, LONG_DRIVE_MINUTES, type DriveDay } from '@/lib/maps/day-drives'

// How long each day spends on the road (docs/integrations/LOCATIONS.md).
// Figures from lib/constants/egypt-road-times.ts: Cairo–Luxor 444 min,
// Luxor–Aswan 154, Cairo–Alexandria 143, Luxor–Edfu 80, Cairo–Giza 5.

const d = (day_number: number, city: string, overnight_city: string | null, extra: Partial<DriveDay> = {}): DriveDay =>
  ({ day_number, city, overnight_city, ...extra })

describe('dayDrives', () => {
  it('a road move: from last night to tonight', () => {
    const drives = dayDrives([d(1, 'Luxor', 'Luxor'), d(2, 'Aswan', 'Aswan', { intercity: 'road' })])
    expect(drives).toHaveLength(1)
    expect(drives[0]).toMatchObject({ day_number: 2, kind: 'move', from: 'Luxor', to: 'Aswan', minutes: 154, long: false, estimate: false })
  })

  it('a move through a third city adds both legs', () => {
    const [drive] = dayDrives([d(1, 'Luxor', 'Luxor'), d(2, 'Edfu', 'Aswan')])
    expect(drive.legs.map(l => `${l.from}-${l.to}`)).toEqual(['Luxor-Edfu', 'Edfu-Aswan'])
    expect(drive.minutes).toBe(80 + drive.legs[1].minutes)
  })

  it('a day trip counts the drive there and back', () => {
    const [drive] = dayDrives([d(1, 'Cairo', 'Cairo'), d(2, 'Alexandria', 'Cairo')])
    expect(drive).toMatchObject({ kind: 'day-trip', from: 'Cairo', to: 'Alexandria', minutes: 286 })
  })

  it('Cairo to Luxor by road is a long day', () => {
    const [drive] = dayDrives([d(1, 'Cairo', 'Cairo'), d(2, 'Luxor', 'Luxor')])
    expect(drive.minutes).toBe(444)
    expect(drive.long).toBe(true)
    expect(drive.minutes).toBeGreaterThan(LONG_DRIVE_MINUTES)
    expect(longDriveMessage(drive)).toBe('About 7h24 by road (Cairo → Luxor). A long day in the vehicle: consider a flight, a train or a night on the way.')
  })

  it('no road time on a flight, train or sleeper day, or aboard a ship', () => {
    expect(dayDrives([d(1, 'Cairo', 'Cairo'), d(2, 'Luxor', 'Luxor', { intercity: 'flight' })])).toEqual([])
    expect(dayDrives([d(1, 'Cairo', 'Cairo'), d(2, 'Luxor', 'Luxor', { transport_type: 'sleeping_train' })])).toEqual([])
    expect(dayDrives([d(1, 'Luxor', 'On board MS Nile'), d(2, 'Aswan', 'On board MS Nile', { is_cruise_day: true })])).toEqual([])
  })

  it('a flight or train service line is a ticket day too', () => {
    expect(dayDrives([d(1, 'Aswan', 'Aswan'), d(2, 'Cairo', 'Giza', { ticket: true })])).toEqual([])
    expect(['flight', 'Train', 'sleeping_train'].every(ticketLine)).toBe(true)
    expect(['transportation', 'accommodation', null].some(ticketLine)).toBe(false)
  })

  it('after a cruise, the next night ashore is not a drive from before it', () => {
    const days = [d(1, 'Cairo', 'Cairo'), d(2, 'Luxor', 'On board MS Nile', { intercity: 'flight' }), d(3, 'Aswan', 'Aswan')]
    expect(dayDrives(days)).toEqual([])
  })

  it('the first day and same-place days have no drive', () => {
    expect(dayDrives([d(1, 'Giza', 'Cairo'), d(2, 'Cairo', 'Giza')])).toEqual([])
  })

  it('a departure day drives from the last night', () => {
    const [drive] = dayDrives([d(1, 'Luxor', 'Luxor'), d(2, 'Hurghada', null)])
    expect(drive).toMatchObject({ kind: 'move', from: 'Luxor', to: 'Hurghada', minutes: 217 })
  })

  it("the company's own figure wins", () => {
    const [drive] = dayDrives([d(1, 'Luxor', 'Luxor'), d(2, 'Aswan', 'Aswan')], [{ city_a: 'aswan', city_b: 'luxor', km: 230, minutes: 220 }])
    expect(drive.minutes).toBe(220)
    expect(drive.legs[0].source).toBe('yours')
  })

  it('unknown places have no drive, never a guess', () => {
    expect(dayDrives([d(1, 'Luxor', 'Luxor'), d(2, 'Nowhere Oasis', 'Nowhere Oasis')])).toEqual([])
  })
})

describe('documentDriveLine', () => {
  it('rounds to a quarter-hour for the client', () => {
    expect(aboutDriveTime(154)).toBe('2h30')
    expect(aboutDriveTime(5)).toBe('15 min')
    const [move] = dayDrives([d(1, 'Luxor', 'Luxor'), d(2, 'Aswan', 'Aswan')])
    expect(documentDriveLine(move)).toBe('About 2h30 by road from Luxor')
    const [trip] = dayDrives([d(1, 'Cairo', 'Cairo'), d(2, 'Alexandria', 'Cairo')])
    expect(documentDriveLine(trip)).toBe('About 2h30 each way by road from Cairo')
  })

  it('never shows a rough estimate to a client', () => {
    expect(documentDriveLine({ day_number: 2, kind: 'move', from: 'A', to: 'B', legs: [], km: 1, minutes: 60, estimate: true, long: false, roadSaid: true })).toBeNull()
  })

  it('a long move shows on documents only when the day says by road', () => {
    const [unsaid] = dayDrives([d(1, 'Cairo', 'Cairo'), d(2, 'Luxor', 'Luxor')])
    expect(documentDriveLine(unsaid)).toBeNull()
    const [said] = dayDrives([d(1, 'Cairo', 'Cairo'), d(2, 'Luxor', 'Luxor', { intercity: 'road' })])
    expect(documentDriveLine(said)).toBe('About 7h30 by road from Cairo')
  })
})

describe('the road line on the itinerary PDF and the share page', () => {
  const pdfText = async (days: unknown[]) => {
    const { generateItineraryPDF } = await import('@/lib/pdf-generator')
    const itinerary = { id: 'i', itinerary_code: 'ITN-1', client_name: 'Tersa', trip_name: 'Nile', start_date: '2026-10-01', end_date: '2026-10-03', num_adults: 2, num_children: 0, currency: 'EUR', total_cost: 100 }
    const doc = generateItineraryPDF(itinerary as never, days as never, { showPricingBreakdown: false }) as unknown as { internal: { pages: string[][] } }
    return doc.internal.pages.flat().join('\n')
  }

  it('the PDF says "About 2h30 by road from Luxor" on the road day', async () => {
    const text = await pdfText([
      { day_number: 1, date: '2026-10-01', title: 'Luxor', city: 'Luxor', overnight_city: 'Luxor', description: '', services: [] },
      { day_number: 2, date: '2026-10-02', title: 'To Aswan', city: 'Aswan', overnight_city: 'Aswan', intercity: 'road', description: '', services: [] },
    ])
    expect(text).toContain('About 2h30 by road from Luxor')
  })

  it('no road line on a day its flight line moves', async () => {
    const text = await pdfText([
      { day_number: 1, date: '2026-10-01', title: 'Aswan', city: 'Aswan', overnight_city: 'Aswan', description: '', services: [] },
      { day_number: 2, date: '2026-10-02', title: 'Fly to Cairo', city: 'Cairo', overnight_city: 'Giza', description: '', services: [{ service_type: 'flight', service_name: 'Aswan to Cairo', quantity: 1, total_cost: 0 }] },
    ])
    expect(text).not.toContain('by road')
  })

  it('the share projection carries the line as text only', async () => {
    const { toClientItinerary } = await import('@/lib/itinerary-share')
    const out = toClientItinerary({}, [{ day_number: 2, road_line: 'About 2h30 by road from Luxor' }, { day_number: 3 }])
    expect(out.days.map(x => x.roadLine)).toEqual(['About 2h30 by road from Luxor', null])
  })
})
