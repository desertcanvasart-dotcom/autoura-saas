import { describe, it, expect } from 'vitest'
import { nightTextMismatches, fixNightText, nameSpans, nightNameWords, mismatchLine, type NightProperty } from '@/lib/pricing/night-text'

const catalog: NightProperty[] = [
  { id: 'h-steig', name: 'Steigenberger Hotel El Tahrir', kind: 'hotel' },
  { id: 'h-passage', name: 'Le Passage Cairo Hotel & Casino', kind: 'hotel' },
  { id: 'h-basma', name: 'Basma Aswan', kind: 'hotel' },
  { id: 'h-park', name: 'Pyramids Park Resort Cairo', kind: 'hotel' },
  { id: 's-crown3', name: 'CROWN III', kind: 'ship' },
  { id: 's-crown1', name: 'CROWN I', kind: 'ship' },
  { id: 's-hamees', name: 'MÖVENPICK HAMEES', kind: 'ship' },
  { id: 's-hamees-lux', name: 'MÖVENPICK MS HAMEES', kind: 'ship' },
]

const item = (rateId: string, name: string) => ({ rateId, name })
const day = (dayNumber: number, description: string, picks: { hotel?: [string, string]; ship?: [string, string] } = {}, title = '') => ({
  dayNumber, title, description,
  slots: [
    { slotId: 'accommodation', selectedItems: picks.hotel ? [item(...picks.hotel), item(`${picks.hotel[0]}_supp`, 'Single Supplement')] : [] },
    { slotId: 'cruise', selectedItems: picks.ship ? [item(...picks.ship)] : [] },
    { slotId: 'entrance_fees', selectedItems: [item('e1', 'Karnak Temple')] },
  ],
})

// ITN-S-2026-7981: the brief named one hotel and ship, the grid priced others.
const trip = [
  day(1, 'Meet on arrival and travel by private road transfer to Steigenberger Hotel El Tahrir. Check in.', { hotel: ['h-passage', 'Le Passage Cairo Hotel & Casino Cairo (standard | bb)'] }),
  day(2, 'Fly to Luxor, visit Karnak, transfer to the Nile cruise for embarkation.', { ship: ['s-crown3', 'CROWN III (4N, standard)'] }),
  day(3, 'Visit the Valley of the Kings. Return to Mövenpick Hamees and continue the cruise.', { ship: ['s-crown3', 'CROWN III (4N, standard)'] }),
  day(4, 'Disembark Mövenpick Hamees, drive to Abu Simbel, transfer to hotel.', { hotel: ['h-basma', 'Basma Aswan Aswan (standard | bb)'] }),
  day(5, 'Check out of Basma Hotel Aswan and fly to Cairo.', { hotel: ['h-park', 'Pyramids Park Resort Cairo Giza (standard | bb)'] }),
  day(6, 'After breakfast, check out and transfer to the airport.'),
]

describe('nightTextMismatches', () => {
  it('finds the days whose text names another hotel or ship than the one priced', () => {
    expect(nightTextMismatches(trip, catalog)).toEqual([
      { dayNumber: 1, kind: 'hotel', named: 'Steigenberger Hotel El Tahrir', priced: 'Le Passage Cairo Hotel & Casino' },
      { dayNumber: 3, kind: 'ship', named: 'MÖVENPICK HAMEES', priced: 'CROWN III' },
      // Disembarking: the ship is the night before's.
      { dayNumber: 4, kind: 'ship', named: 'MÖVENPICK HAMEES', priced: 'CROWN III' },
    ])
  })

  it('leaves the night before\'s property alone (check-out, disembarkation)', () => {
    expect(nightTextMismatches(trip, catalog).some(m => m.dayNumber === 5)).toBe(false)
  })

  it('says nothing when the text names the property that is priced', () => {
    const ok = [day(1, 'Transfer to Le Passage Cairo Hotel & Casino.', { hotel: ['h-passage', 'Le Passage Cairo Hotel & Casino Cairo (standard | bb)'] })]
    expect(nightTextMismatches(ok, catalog)).toEqual([])
  })

  it('reads a pick whose rate is not in the catalog by its own name', () => {
    const ok = [day(1, 'Transfer to Le Passage Cairo Hotel & Casino.', { hotel: ['gone', 'Le Passage Cairo Hotel & Casino Cairo (standard | bb)'] })]
    expect(nightTextMismatches(ok, catalog)).toEqual([])
  })

  it('does not take CROWN III for CROWN I', () => {
    const ok = [day(1, 'Board CROWN III for lunch.', { ship: ['s-crown3', 'CROWN III (4N, standard)'] })]
    expect(nightTextMismatches(ok, catalog)).toEqual([])
  })

  it('claims nothing on a trip that prices no nights (tours only)', () => {
    expect(nightTextMismatches([day(1, 'Pick-up from Steigenberger Hotel El Tahrir.')], catalog)).toEqual([])
  })

  it('claims nothing when no property of that kind is priced to put in its place', () => {
    const d = [day(1, 'Lunch near Steigenberger Hotel El Tahrir, then embark.', { ship: ['s-crown3', 'CROWN III (4N, standard)'] })]
    expect(nightTextMismatches(d, catalog)).toEqual([])
  })

  it('reads the title too', () => {
    const d = [day(1, '', { hotel: ['h-passage', 'Le Passage'] }, 'Arrival — Steigenberger El Tahrir')]
    expect(nightTextMismatches(d, catalog)).toHaveLength(1)
  })
})

describe('nameSpans', () => {
  it('does not join words across a sentence', () => {
    const words = nightNameWords('Cairo Pyramids Hotel', 'hotel')
    expect(nameSpans('A day in Cairo. Pyramids of Giza follow.', words, 'hotel')).toEqual([])
    expect(nameSpans('Stay at Cairo Pyramids Hotel tonight.', words, 'hotel')).toHaveLength(1)
  })

  it('ignores a name with nothing distinctive', () => {
    expect(nightNameWords('Grand Hotel', 'hotel')).toEqual([])
  })
})

describe('a one-word ship name that is also an ordinary word', () => {
  const ships: NightProperty[] = [...catalog, { id: 's-roman', name: 'ROMAN', kind: 'ship' }, { id: 's-agatha', name: 'AGATHA', kind: 'ship' }]
  const words = nightNameWords('ROMAN', 'ship')

  it('is not the ship in "a Roman chapel" (ITN-S-2026-7981 day 2, 2026-12-05)', () => {
    const d = [day(2, 'Luxor Temple, with a Roman chapel and an active mosque within its walls. Tonight you stay aboard the CROWN III.', { ship: ['s-crown3', 'CROWN III (4N, standard)'] })]
    expect(nightTextMismatches(d, ships)).toEqual([])
    expect(nameSpans('Built by Agatha Christie fans? No: a Roman theatre.', nightNameWords('AGATHA', 'ship'), 'ship')).toEqual([])
  })

  it('is the ship where the text plainly means it', () => {
    for (const text of ['Embark the ROMAN in Luxor.', 'Four nights aboard the Roman.', 'Sail on MS Roman to Aswan.', 'The Roman cruise sails at noon.']) {
      expect(nameSpans(text, words, 'ship'), text).toHaveLength(1)
    }
    const d = [day(3, 'Return aboard the Roman and continue south.', { ship: ['s-crown3', 'CROWN III (4N, standard)'] })]
    expect(nightTextMismatches(d, ships).map(m => m.named)).toEqual(['ROMAN'])
  })
})

describe('fixNightText', () => {
  it('writes the priced name in place of the other, whole name as written', () => {
    const fixed = fixNightText(trip, catalog)
    expect(fixed[0].description).toBe('Meet on arrival and travel by private road transfer to Le Passage Cairo Hotel & Casino. Check in.')
    expect(fixed[2].description).toBe('Visit the Valley of the Kings. Return to CROWN III and continue the cruise.')
    expect(fixed[3].description).toBe('Disembark CROWN III, drive to Abu Simbel, transfer to hotel.')
    expect(fixed[4]).toBe(trip[4])
    expect(nightTextMismatches(fixed, catalog)).toEqual([])
  })

  it('fixes only the days asked for', () => {
    const fixed = fixNightText(trip, catalog, [3])
    expect(fixed[0]).toBe(trip[0])
    expect(nightTextMismatches(fixed, catalog).map(m => m.dayNumber)).toEqual([1, 4])
  })

  it('fixes every mention in a day', () => {
    const d = [day(1, 'Sail on MS Hamees. Dinner aboard Mövenpick Hamees.', { ship: ['s-crown3', 'CROWN III (4N, standard)'] })]
    expect(fixNightText(d, catalog)[0].description).toBe('Sail on CROWN III. Dinner aboard CROWN III.')
  })
})

describe('mismatchLine', () => {
  it('reads as a sentence', () => {
    expect(mismatchLine({ dayNumber: 3, kind: 'ship', named: 'MÖVENPICK HAMEES', priced: 'CROWN III' }))
      .toBe('Day 3 names MÖVENPICK HAMEES, but the cruise is priced at CROWN III.')
  })
})

describe('shipsNamedOffTier', () => {
  const ships = [
    { name: 'CROWN III', tier: 'standard' },
    { name: 'MÖVENPICK HAMEES', tier: 'deluxe' },
    { name: 'MÖVENPICK MS HAMEES', tier: 'luxury' },
  ]
  it('names a ship the text mentions that has no rate in the trip\'s tier', async () => {
    const { shipsNamedOffTier } = await import('@/lib/pricing/night-text')
    expect(shipsNamedOffTier('4 nights aboard Mövenpick Hamees, Luxor to Aswan', ships, 'standard'))
      .toEqual([{ name: 'MÖVENPICK HAMEES', tiers: ['deluxe', 'luxury'] }])
    expect(shipsNamedOffTier('4 nights aboard Mövenpick Hamees', ships, 'deluxe')).toEqual([])
    expect(shipsNamedOffTier('4 nights aboard Crown III', ships, 'standard')).toEqual([])
  })
})

describe('cruisePicksAgainstTier', () => {
  const ships = [
    { name: 'CROWN III', tier: 'standard' },
    { name: 'M/S A SARA', tier: 'budget' },
    { name: 'MÖVENPICK HAMEES', tier: 'deluxe' },
  ]
  it('says a named ship of another tier that was used, one that was missed, and an unnamed off-tier pick', async () => {
    const { cruisePicksAgainstTier } = await import('@/lib/pricing/night-text')
    expect(cruisePicksAgainstTier('3 nights aboard M/S A Sara', ships, [{ name: 'M/S A SARA', tier: 'budget' }], 'standard'))
      .toEqual({ usedNamed: [{ name: 'M/S A SARA', tier: 'budget' }], missedNamed: [], unnamedOffTier: [] })
    expect(cruisePicksAgainstTier('3 nights aboard M/S A Sara', ships, [{ name: 'CROWN III', tier: 'standard' }], 'standard'))
      .toEqual({ usedNamed: [], missedNamed: [{ name: 'M/S A SARA', tiers: ['budget'] }], unnamedOffTier: [] })
    expect(cruisePicksAgainstTier('3 nights on a Nile cruise', ships, [{ name: 'MÖVENPICK HAMEES', tier: 'deluxe' }], 'standard'))
      .toEqual({ usedNamed: [], missedNamed: [], unnamedOffTier: [{ name: 'MÖVENPICK HAMEES', tier: 'deluxe' }] })
    expect(cruisePicksAgainstTier('3 nights aboard Crown III', ships, [{ name: 'CROWN III', tier: 'standard' }], 'standard'))
      .toEqual({ usedNamed: [], missedNamed: [], unnamedOffTier: [] })
  })
})
