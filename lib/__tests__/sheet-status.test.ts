import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { savedSheet, sheetOutOfDate } from '@/app/pricing-grid/lib/sheet-status'
import GridSummary from '@/app/pricing-grid/components/GridSummary'
import type { GridConfig, GridDay, GridTotals } from '@/app/pricing-grid/types'

// A cost sheet in Google Drive is a copy: say so once the quote moves on.
const config = { pax: 2, passport: 'eu', currency: 'EUR', marginPercent: 30, withGuide: true, startDate: '2027-03-01', clientType: 'b2c', tier: 'standard' } as unknown as GridConfig
const car = { rateId: 'car', name: 'Day tour car', rateEur: 100, rateNonEur: 120 }
const transfer = { rateId: 'dinner', name: 'Dinner transfer', rateEur: 20, rateNonEur: 20 }
const day = (...items: unknown[]) => [{ dayNumber: 1, city: 'Cairo', slots: [{ slotId: 'route', selectedItems: items, customAmount: 0 }] }] as unknown as GridDay[]
const totals = (net: number) => ({ costPerPerson: net / 2, totalCost: net, marginAmount: net * 0.3, sellingPricePerPerson: net * 0.65, sellingPriceTotal: net * 1.3 }) as GridTotals
const sheet = savedSheet('https://docs.google.com/x', day(car), config, totals(100))

describe('the sheet saved to Google Drive', () => {
  it('is current until the quote changes, and saving the trip is not a change', () => {
    expect(sheetOutOfDate(null, day(car), config, totals(100))).toBeNull()
    expect(sheetOutOfDate(sheet, day(car), { ...config, itineraryId: 'i', itineraryCode: 'ITN-1' } as GridConfig, totals(100))).toBeNull()
  })
  it('says both costs when a line is added, and is current again when it is taken off', () => {
    expect(sheetOutOfDate(sheet, day(car, transfer), config, totals(120))).toBe(
      'The Google Sheet is out of date: the quote changed after it was saved. Its net cost is EUR 100.00; the quote\'s is now EUR 120.00. Save to Google Drive again for a new one.')
    expect(sheetOutOfDate(sheet, day(car), config, totals(100))).toBeNull()
  })
  it('notices a markup, a date, or a swap at the same price, without comparing costs', () => {
    for (const note of [
      sheetOutOfDate(sheet, day(car), { ...config, marginPercent: 35 }, totals(100)),
      sheetOutOfDate(sheet, day(car), { ...config, startDate: '2027-03-02' }, totals(100)),
      sheetOutOfDate(sheet, day({ ...car, name: 'Another car' }), config, totals(100)),
      sheetOutOfDate(sheet, day(car), { ...config, currency: 'USD', exchangeRate: 1.1 } as GridConfig, totals(100)),
    ]) {
      expect(note).toContain('out of date')
      expect(note).not.toContain('net cost')
    }
  })
  it('shows beside the link', () => {
    const html = (driveSheetNote: string | null) => renderToStaticMarkup(createElement(GridSummary, {
      totals: totals(120), config, dayCount: 1, onSave: () => {}, onSaveToDrive: async () => {}, driveSheetUrl: sheet.url, driveSheetNote,
    }))
    expect(html('The Google Sheet is out of date.')).toContain('Open Google Sheet (out of date)')
    expect(html(null)).not.toContain('out of date')
  })
})
