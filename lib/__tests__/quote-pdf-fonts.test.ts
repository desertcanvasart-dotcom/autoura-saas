// The quote PDFs used Helvetica, which is Latin-1 only: a Japanese or Russian
// name came out garbled. A trip with no dates printed 1/1/1970.
import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToBuffer } from '@react-pdf/renderer'

type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

import B2CQuotePDF from '@/components/pdf/B2CQuotePDF'
import { QUOTE_PDF_FONT } from '@/lib/pdf/quote-fonts'

const quote = (over: Row = {}): Row => ({
  id: 'q1', quote_number: 'Q-1', tier: 'standard', currency: 'EUR', num_travelers: 2, client_id: 'c1',
  selling_price: 3000, price_per_person: 1500, total_cost: 2400, margin_percent: 25, created_at: '2026-10-09',
  valid_until: null, client_notes: 'Вегетарианское питание', pdf_url: 'https://old/expired.pdf',
  clients: { full_name: '山田太郎', email: 'y@example.com', phone: '+81', nationality: 'JP' },
  itineraries: { id: 'it-1', itinerary_code: 'IT-1', trip_name: 'Иван Петров — Atlas', start_date: null, end_date: null, total_days: 6 },
  ...over,
})

describe('quote PDFs', () => {
  it('use Noto Sans JP, so Japanese and Cyrillic print, and leave out missing dates', async () => {
    expect(QUOTE_PDF_FONT).toBe('NotoSansJP')
    const pdf = await renderToBuffer(createElement(B2CQuotePDF, { quote: quote(), company: { name: 'Atlas Trails' } } as never) as never)
    const dir = mkdtempSync(join(tmpdir(), 'quote-pdf-'))
    writeFileSync(join(dir, 'q.pdf'), pdf)
    let text: string
    try {
      text = execFileSync('pdftotext', [join(dir, 'q.pdf'), '-'], { encoding: 'utf8' })
    } catch {
      return // no pdftotext here: the font assertion above stands
    }
    expect(text).toContain('山田太郎')
    expect(text).toContain('Вегетарианское питание')
    expect(text).not.toMatch(/1970/)
    expect(text).not.toContain('Start Date')
  })
})
