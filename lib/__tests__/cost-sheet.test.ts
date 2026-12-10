import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import type { GridConfig, GridDay, SelectedItem, SlotValue } from '@/app/pricing-grid/types'
import { calculateGrandTotals } from '@/app/pricing-grid/lib/calculator'
import { buildCostSheet, costSheetFileName, type CostSheet } from '@/app/pricing-grid/lib/cost-sheet'
import { costSheetTables } from '@/app/pricing-grid/lib/cost-sheet-xlsx'
import { columnName, safeSheetName, storedZip, writeXlsx } from '@/lib/xlsx/write-xlsx'

// docs/plans/COST-EXPORT.md: with the percentages unchanged, the sheet adds up
// to what the Quote Builder shows.

const item = (id: string, rate: number, extra: Partial<SelectedItem> = {}): SelectedItem => ({ rateId: id, name: id, rateEur: rate, rateNonEur: rate + 10, ...extra })
const slot = (slotId: string, ...selectedItems: SelectedItem[]): SlotValue => ({ slotId, selectedItems, customAmount: 0 })
const typed = (slotId: string, amount: number): SlotValue => ({ slotId, selectedItems: [], customAmount: amount })
const dayOf = (n: number, city: string, ...slots: SlotValue[]): GridDay => ({ id: `d${n}`, dayNumber: n, title: '', city, description: '', isExpanded: false, slots })

const trip = (): GridDay[] => [
  dayOf(1, 'Cairo',
    slot('route', item('Airport car', 40)),
    slot('airport_services', item('Meet and assist', 25)),
    slot('accommodation', item('Nile hotel', 95.5), item('Single Supplement', 60)),
    slot('meals', item('Dinner', 22.25))),
  dayOf(2, 'Cairo',
    slot('route', item('Day car', 85)),
    slot('guide', item('Guide full day', 70)),
    slot('entrance_fees', item('Pyramids', 27.4, { childDiscountPercent: 50 }), item('Museum', 31)),
    slot('experiences', item('Camel ride', 15), item('Felucca boat', 60, { pricingBasis: 'per_unit', unitCapacity: 4 }), item('Sound show', 80, { pricingBasis: 'flat' })),
    slot('tipping', item('Driver tip', 8, { tipRole: 'driver' }), item('Guide tip', 12, { tipRole: 'guide' })),
    typed('other_pp', 13.33),
    slot('accommodation', item('Nile hotel', 95.5))),
  dayOf(3, 'Aswan',
    slot('flights', item('Cairo to Aswan', 110)),
    typed('other_group', 45),
    slot('cruise', item('Nile cruise', 140))),
]

const config = (extra: Partial<GridConfig> = {}) => ({
  clientType: 'b2c', pax: 3, passport: 'non_eu', withGuide: true, marginPercent: 25, currency: 'EUR', exchangeRate: null,
  startDate: '2027-03-14', clientName: 'Demo Client', clientEmail: '', clientPhone: '', tourName: 'Cairo & Aswan', ...extra,
}) as unknown as GridConfig

/** What Excel shows with the percentages unchanged. */
function excelTotals(sheet: CostSheet) {
  const net = sheet.lines.reduce((s, l) => s + l.netCost, 0)
  const selling = sheet.lines.reduce((s, l) => s + l.netCost * (1 + l.markupPercent / 100), 0)
  return { net, selling }
}

function check(days: GridDay[], c: GridConfig, extra = 0) {
  const totals = calculateGrandTotals(days, c, { throughoutGroupExtraEur: extra })
  const sheet = buildCostSheet({ days, config: c, totals, throughoutGroupExtraEur: extra })
  const got = excelTotals(sheet)
  const rate = c.exchangeRate ?? 1
  // Each line is rounded to the cent; so is each person's price in the app.
  const slack = 0.006 * (sheet.lines.length + c.pax)
  expect(Math.abs(got.net - totals.totalCost * rate)).toBeLessThanOrEqual(slack)
  expect(Math.abs(got.selling - totals.sellingPriceTotal * rate)).toBeLessThanOrEqual(slack * 1.5)
  return { sheet, totals }
}

describe('the sheet adds up to the Quote Builder', () => {
  it('one markup', () => {
    const { sheet } = check(trip(), config())
    expect(sheet.lines.every(l => l.markupPercent === 25)).toBe(true)
  })
  it('markup by type', () => {
    const { sheet } = check(trip(), config({ markupByType: { stay: 12, tickets: 0, transport: 35 } }))
    expect(sheet.lines.find(l => l.item === 'Pyramids')?.markupPercent).toBe(0)
    expect(sheet.lines.find(l => l.item === 'Nile cruise')?.markupPercent).toBe(12)
    expect(sheet.byType.find(t => t.type === 'transport')?.markupPercent).toBe(35)
  })
  it('EU passport, two guests, one guest (single supplement)', () => {
    check(trip(), config({ passport: 'eu', pax: 2 }))
    const { sheet } = check(trip(), config({ pax: 1 }))
    expect(sheet.lines.some(l => l.item === 'Single Supplement')).toBe(true)
  })
  it('no guide: the guide and guide tips are not sold', () => {
    const { sheet } = check(trip(), config({ withGuide: false }))
    expect(sheet.lines.some(l => l.item === 'Guide full day' || l.item === 'Guide tip')).toBe(false)
    expect(sheet.lines.some(l => l.item === 'Driver tip')).toBe(true)
  })
  it('per unit and per group items show their quantity', () => {
    const { sheet } = check(trip(), config({ pax: 6 }))
    expect(sheet.lines.find(l => l.item === 'Felucca boat')).toMatchObject({ basis: 'per_unit', quantity: 2, unitCost: 70, netCost: 140 })
    expect(sheet.lines.find(l => l.item === 'Sound show')).toMatchObject({ basis: 'per_group', quantity: 1, netCost: 90 })
    expect(sheet.lines.find(l => l.item === 'Camel ride')).toMatchObject({ basis: 'per_person', quantity: 6, netCost: 150 })
  })
  it('children, with their discounts as lines of their own', () => {
    const { sheet, totals } = check(trip(), config({ pax: 4, childAges: [4, 9], markupByType: { tickets: 5 } }))
    expect(totals.children).toHaveLength(2)
    const childLines = sheet.lines.filter(l => l.basis === 'per_child')
    expect(childLines.length).toBeGreaterThan(0)
    expect(childLines.every(l => l.netCost < 0)).toBe(true)
    expect(sheet.childAges).toEqual([4, 9])
  })
  it('a travelling guide\'s bed, meals and seats', () => {
    const { sheet } = check(trip(), config({ guideMode: 'throughout' }), 57.5)
    expect(sheet.lines.find(l => l.service === 'Travelling guide')).toMatchObject({ type: 'guide', netCost: 57.5 })
  })
  it('in another currency', () => {
    const { sheet } = check(trip(), config({ currency: 'USD', exchangeRate: 1.0837 }))
    expect(sheet.exchangeRate).toBe(1.0837)
    expect(sheet.currency).toBe('USD')
  })
  it('dates follow the start date', () => {
    const { sheet } = check(trip(), config())
    expect(sheet.lines.find(l => l.day === 3)?.date).toBe('2027-03-16')
    expect(sheet.endDate).toBe('2027-03-16')
  })
})

describe('the workbook', () => {
  const sheet = buildCostSheet({ days: trip(), config: config({ markupByType: { stay: 12 } }), totals: calculateGrandTotals(trip(), config({ markupByType: { stay: 12 } })) })
  const tables = costSheetTables(sheet, new Date('2026-12-10T09:00:00Z'))

  it('sells each line by formula from its own markup', () => {
    const costs = tables[0]
    const header = costs.rows.findIndex(r => (r[0] as { value?: string } | null)?.value === 'Day')
    expect(costs.freezeRows).toBe(header + 1)
    const firstLine = costs.rows[header + 1]
    const r = header + 2
    expect(firstLine[11]).toEqual({ formula: `J${r}*(1+K${r}/100)`, style: 'money' })
    expect(firstLine[12]).toEqual({ formula: `L${r}-J${r}`, style: 'money' })
    const total = costs.rows[header + 1 + sheet.lines.length]
    expect(total[9]).toEqual({ formula: `SUM(J${r}:J${r + sheet.lines.length - 1})`, style: 'moneyBold' })
  })
  it('has a by-type sheet read from the costs, and no group sizes unless B2B', () => {
    expect(tables.map(t => t.name)).toEqual(['Costs', 'By type'])
    expect(JSON.stringify(tables[1].rows[1])).toContain('SUMIF(Costs!$D$')
  })
  it('B2B adds the group sizes', () => {
    const b2b = buildCostSheet({ days: trip(), config: config({ clientType: 'b2b' }), totals: calculateGrandTotals(trip(), config({ clientType: 'b2b' })), sizes: [{ pax: 2, totalCost: 1000 }, { pax: 4, totalCost: 1600, markupAdjustment: -20 }] })
    expect(b2b.sizes).toEqual([{ pax: 2, netCost: 1000, sellingPrice: 1250 }, { pax: 4, netCost: 1600, sellingPrice: 1980 }])
    expect(costSheetTables(b2b).map(t => t.name)).toEqual(['Costs', 'By type', 'Group sizes'])
  })
  it('is a real .xlsx with the formulas in it', async () => {
    const bytes = await writeXlsx(tables, 'uint8array')
    const zip = await JSZip.loadAsync(bytes)
    expect(Object.keys(zip.files)).toEqual(expect.arrayContaining(['[Content_Types].xml', 'xl/workbook.xml', 'xl/styles.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml']))
    const xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    expect(xml).toContain('<f>J13*(1+K13/100)</f>')
    expect(xml).toContain('Cairo &amp; Aswan: trip costs')
    expect(xml).toContain('state="frozen"')
    expect(await zip.file('xl/workbook.xml')!.async('string')).toContain('fullCalcOnLoad="1"')
  })
})

describe('helpers', () => {
  it('column names', () => {
    expect([0, 12, 25, 26, 51, 52, 701, 702].map(columnName)).toEqual(['A', 'M', 'Z', 'AA', 'AZ', 'BA', 'ZZ', 'AAA'])
  })
  it('sheet names and file names are safe', () => {
    expect(safeSheetName('Costs: [day/1]?')).toBe('Costs   day 1')
    expect(safeSheetName('x'.repeat(40))).toHaveLength(31)
    expect(costSheetFileName('Cairo & Aswan — Nile', new Date('2026-12-10T12:00:00Z'))).toBe('Cairo-Aswan-Nile-costs-2026-12-10.xlsx')
    expect(costSheetFileName('Égypte été', new Date('2026-12-10T12:00:00Z'))).toBe('Egypte-ete-costs-2026-12-10.xlsx')
    expect(costSheetFileName('***', new Date('2026-12-10T12:00:00Z'))).toBe('trip-costs-2026-12-10.xlsx')
  })
  it('the zip carries the right checksums and names', async () => {
    const zip = await JSZip.loadAsync(storedZip([['a.txt', new TextEncoder().encode('123456789')], ['é/b.txt', new Uint8Array(0)]]))
    expect(await zip.file('a.txt')!.async('string')).toBe('123456789')
    expect(zip.file('é/b.txt')).not.toBeNull()
    // The standard CRC-32 check value for "123456789".
    const bytes = storedZip([['a', new TextEncoder().encode('123456789')]])
    expect(new DataView(bytes.buffer).getUint32(14, true)).toBe(0xcbf43926)
  })
  it('rejects two sheets of the same name', async () => {
    await expect(writeXlsx([{ name: 'A', rows: [] }, { name: 'a', rows: [] }], 'uint8array')).rejects.toThrow()
  })
})
