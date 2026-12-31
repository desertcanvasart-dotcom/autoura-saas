// The trip cost sheet as an Excel workbook (docs/plans/COST-EXPORT.md).
// Selling price, profit and every total are formulas, so changing one line's
// markup in Excel updates the whole trip.

import { BASIS_LABELS, type CostSheet } from './cost-sheet'
import { writeXlsx, type Cell, type Sheet } from '@/lib/xlsx/write-xlsx'

const COST_COLUMNS = ['Day', 'Date', 'City', 'Type of service', 'Quote Builder row', 'Item', 'Charged', 'Unit cost', 'Quantity', 'Net cost', 'Markup %', 'Selling price', 'Profit']

function shortDate(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(`${iso}T00:00:00Z`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

const money = (value: number): Cell => ({ value, style: 'money' })
const label = (value: string): Cell => ({ value, style: 'bold' })

/** The sheets, as plain data (tests read them without unzipping). */
export function costSheetTables(sheet: CostSheet, madeAt: Date = new Date()): Sheet[] {
  const children = sheet.childAges.length > 0
    ? `${sheet.guests - sheet.childAges.length} adults, ${sheet.childAges.length} ${sheet.childAges.length === 1 ? 'child' : 'children'} (${sheet.childAges.map(a => (a === null ? 'age not given' : `age ${a}`)).join(', ')})`
    : `${sheet.guests} ${sheet.guests === 1 ? 'guest' : 'guests'}`
  const dates = sheet.startDate
    ? `${shortDate(sheet.startDate)}${sheet.endDate && sheet.endDate !== sheet.startDate ? ` to ${shortDate(sheet.endDate)}` : ''}`
    : 'No date set'

  const top: Cell[][] = [
    [{ value: `${sheet.tripName}: trip costs`, style: 'title' }],
    [label('Quote'), sheet.quoteNumber ?? 'Not saved yet'],
    [label('Client'), sheet.clientName || ''],
    [label('Dates'), dates],
    [label('Guests'), children],
    [label('Passport'), sheet.passport],
    [label('Guide'), sheet.guideLanguage || 'Yes'],
    [label('Currency'), sheet.exchangeRate ? `${sheet.currency} (rates converted at ${sheet.exchangeRate})` : sheet.currency],
    [label('Made'), madeAt.toISOString().slice(0, 16).replace('T', ' ') + ' UTC'],
    [{ value: 'Net costs from your rates. Change any Markup % and the selling price and totals update. Changes here do not go back into Autoura.', style: 'note' }],
    [],
  ]
  const headerRow = top.length + 1 // 1-based row of the column headings
  const first = headerRow + 1
  const rows: Cell[][] = [...top, COST_COLUMNS.map(value => ({ value, style: 'header' as const }))]

  sheet.lines.forEach((line, i) => {
    const r = first + i
    rows.push([
      line.day ?? '',
      shortDate(line.date),
      line.city,
      typeLabel(sheet, line.type),
      line.service,
      line.item,
      BASIS_LABELS[line.basis],
      money(line.unitCost),
      line.quantity,
      money(line.netCost),
      { value: line.markupPercent, style: 'percent' },
      { formula: `J${r}*(1+K${r}/100)`, style: 'money' },
      { formula: `L${r}-J${r}`, style: 'money' },
    ])
  })
  const last = first + sheet.lines.length - 1
  const totalRow = last + 1
  const any = sheet.lines.length > 0
  const sum = (col: string) => (any ? { formula: `SUM(${col}${first}:${col}${last})`, style: 'moneyBold' as const } : { value: 0, style: 'moneyBold' as const })
  rows.push([label('Total'), '', '', '', '', '', '', '', '', sum('J'), '', sum('L'), sum('M')])
  if (sheet.guests > 0) {
    rows.push([label(sheet.childAges.length > 0 ? 'Per guest (average)' : 'Per person'), '', '', '', '', '', '', '', '',
      { formula: `J${totalRow}/${sheet.guests}`, style: 'money' }, '',
      { formula: `L${totalRow}/${sheet.guests}`, style: 'money' },
      { formula: `M${totalRow}/${sheet.guests}`, style: 'money' }])
  }
  rows.push([])
  rows.push([{ value: `As priced in Autoura: net ${fmt(sheet.app.netCost)}, selling ${fmt(sheet.app.sellingPrice)} ${sheet.currency}. With the percentages unchanged, the totals above match it, give or take a few cents of rounding.`, style: 'note' }])

  const costs: Sheet = {
    name: 'Costs',
    rows,
    widths: [6, 13, 14, 22, 18, 42, 14, 12, 9, 13, 10, 13, 12],
    freezeRows: headerRow,
  }

  // By type: read from the Costs sheet, so it follows any change made there.
  const typeRows: Cell[][] = [
    ['Type of service', 'Net cost', 'Selling price', 'Profit', 'Markup on cost'].map(value => ({ value, style: 'header' as const })),
  ]
  const range = (col: string) => `Costs!$${col}$${first}:$${col}$${Math.max(first, last)}`
  sheet.byType.forEach((t, i) => {
    const r = i + 2
    typeRows.push([
      t.label,
      { formula: `SUMIF(${range('D')},A${r},${range('J')})`, style: 'money' },
      { formula: `SUMIF(${range('D')},A${r},${range('L')})`, style: 'money' },
      { formula: `C${r}-B${r}`, style: 'money' },
      { formula: `IF(B${r}=0,0,ROUND(D${r}/B${r}*100,2))`, style: 'percent' },
    ])
  })
  const tl = sheet.byType.length + 1
  typeRows.push([
    label('Total'),
    { formula: sheet.byType.length ? `SUM(B2:B${tl})` : '0', style: 'moneyBold' },
    { formula: sheet.byType.length ? `SUM(C2:C${tl})` : '0', style: 'moneyBold' },
    { formula: `C${tl + 1}-B${tl + 1}`, style: 'moneyBold' },
    { formula: `IF(B${tl + 1}=0,0,ROUND(D${tl + 1}/B${tl + 1}*100,2))`, style: 'percent' },
  ])
  const sheets: Sheet[] = [costs, { name: 'By type', rows: typeRows, widths: [26, 14, 14, 14, 15], freezeRows: 1 }]

  if (sheet.sizes && sheet.sizes.length > 0) {
    const sizeRows: Cell[][] = [
      ['Group size', 'Net cost', 'Selling price', 'Profit', 'Net per person', 'Selling per person'].map(value => ({ value, style: 'header' as const })),
    ]
    sheet.sizes.forEach((s, i) => {
      const r = i + 2
      if (s.onRequest) {
        sizeRows.push([s.pax, 'On request'])
        return
      }
      sizeRows.push([
        s.pax,
        money(s.netCost),
        money(s.sellingPrice),
        { formula: `C${r}-B${r}`, style: 'money' },
        { formula: `B${r}/A${r}`, style: 'money' },
        { formula: `C${r}/A${r}`, style: 'money' },
      ])
    })
    sizeRows.push([])
    sizeRows.push([{ value: 'The same trip at each group size, as the B2B rate sheet prices it: the vehicle is chosen for the size and beds are at the double rate.', style: 'note' }])
    sheets.push({ name: 'Group sizes', rows: sizeRows, widths: [11, 14, 14, 14, 15, 17], freezeRows: 1 })
  }
  return sheets
}

function typeLabel(sheet: CostSheet, type: string): string {
  return sheet.byType.find(t => t.type === type)?.label ?? type
}

function fmt(n: number): string {
  return n.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function costSheetWorkbook(sheet: CostSheet, madeAt?: Date): Promise<Blob> {
  return writeXlsx(costSheetTables(sheet, madeAt), 'blob')
}
