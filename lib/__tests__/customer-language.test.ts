import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToBuffer } from '@react-pdf/renderer'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import B2CQuotePDF from '@/components/pdf/B2CQuotePDF'
import { CUSTOMER_LANGUAGES, languageFromPreferred } from '@/lib/customer-language/languages'
import { checkCustomerTranslation } from '@/lib/customer-language/check'
import { PDF_WORDS, fill } from '@/lib/customer-language/words'
import { pdfSources, pdfText } from '@/lib/customer-language/pdf-text'
import { sourceHash } from '@/lib/customer-language/source-hash'
import { draftBatch, translatorFrom, type TranslationItem } from '@/lib/customer-language/translations'
import { b2cPdfLanguage } from '@/lib/customer-language/quote-pdf'
import type { ModelCall } from '@/lib/publish/engine/engine'

// docs/plans/CUSTOMER-LANGUAGE.md, stage A.

describe('the client\'s saved language', () => {
  it.each([['Spanish', 'es'], ['español', 'es'], ['ja', 'ja'], ['German', 'de'], ['Arabic', 'en'], ['', 'en'], [null, 'en']])('%s → %s', (v, code) => {
    expect(languageFromPreferred(v as string | null)).toBe(code)
  })
})

describe('the fixed wording', () => {
  it('every language has every label, with the same blanks', () => {
    const keys = Object.keys(PDF_WORDS.en).sort()
    const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    for (const code of CUSTOMER_LANGUAGES) {
      expect(Object.keys(PDF_WORDS[code]).sort()).toEqual(keys)
      for (const k of keys) {
        const key = k as keyof typeof PDF_WORDS.en
        expect(PDF_WORDS[code][key].trim(), `${code}.${k}`).not.toBe('')
        expect(blanks(PDF_WORDS[code][key]), `${code}.${k}`).toBe(blanks(PDF_WORDS.en[key]))
      }
    }
  })
  it('fills the blanks', () => {
    expect(fill(PDF_WORDS.ja.days, { n: 8 })).toBe('8日間')
    expect(fill(PDF_WORDS.de.page, { n: 1, total: 3 })).toBe('Seite 1 von 3')
  })
})

describe('a translation keeps the facts', () => {
  it('passes a faithful one in each language', () => {
    expect(checkCustomerTranslation(`Book by 15 January 2027 for $1,250.`, `Reserve antes del 15 de enero de 2027 por 1.250 $.`, 'es')).toEqual([])
    expect(checkCustomerTranslation(`Book by 15 January 2027 for $1,250.`, `Réservez avant le 15 janvier 2027 pour 1\u202f250 $.`, 'fr')).toEqual([])
    expect(checkCustomerTranslation('From 9.30 to 1,250 m', 'De 9:30 à 1 250 m', 'fr')).toEqual([])
    expect(checkCustomerTranslation('Day 2, 3 hours', 'Jour 2, 4 heures', 'fr').map(p => p.rule)).toEqual(['numbers'])
    expect(checkCustomerTranslation('Valid until 15 January 2027', '有効期限：2027年1月15日', 'ja')).toEqual([])
    expect(checkCustomerTranslation('Every Monday and Friday', 'Jeden Montag und Freitag', 'de')).toEqual([])
    expect(checkCustomerTranslation('Every Monday and Friday', '毎週月曜日と金曜日', 'ja')).toEqual([])
    // "may" and "Sun" are words, not dates.
    expect(checkCustomerTranslation('The price may change. Sun on the deck.', 'El precio puede cambiar. Sol en la cubierta.', 'es')).toEqual([])
    expect(checkCustomerTranslation('From 2 Jan', 'Desde el 2 de enero', 'es')).toEqual([])
  })
  it('refuses a changed number, price or date', () => {
    expect(checkCustomerTranslation('3 nights in Luxor', '4 notti a Luxor', 'it').map(p => p.rule)).toEqual(['numbers'])
    expect(checkCustomerTranslation('Total $900', 'Total £900', 'es').map(p => p.rule)).toEqual(['currency'])
    expect(checkCustomerTranslation('Every Monday', 'Cada lunes y martes', 'es').map(p => p.rule)).toEqual(['dates'])
    expect(checkCustomerTranslation('Sailing in March', '4月に出航', 'ja').map(p => p.rule)).toEqual(['dates'])
    expect(checkCustomerTranslation('Sailing in March', '3月に出航', 'ja')).toEqual([])
    expect(checkCustomerTranslation('Open on Monday', 'Ouvert le mardi', 'fr').map(p => p.rule)).toEqual(['dates'])
  })
})

const quote = {
  quote_number: 'Q-1', tier: 'standard', currency: 'EUR', num_travelers: 2, selling_price: 3000, price_per_person: 1500,
  total_cost: 2400, margin_percent: 25, cost_breakdown: { accommodation: 900, guide: 0 }, created_at: '2026-10-09', valid_until: '2026-11-09',
  client_notes: 'We hold the rooms for 7 days.',
  clients: { full_name: 'Ana', email: null, phone: null, nationality: null },
  itineraries: { itinerary_code: 'IT-1', trip_name: 'Classic Egypt', start_date: '2026-11-01', end_date: '2026-11-04', total_days: 4 },
}
const story = { opening: ['Welcome to Egypt.'], days: [{ dayNumber: 1, date: '2026-11-01', title: 'Arrival in Cairo', paragraphs: ['We meet you at the airport.'] }] }

describe('what the PDF prints is what the sender approves', () => {
  it('lists each sentence once, in reading order', () => {
    expect(pdfSources(pdfText(quote as never, story as never))).toEqual([
      'Classic Egypt', 'Standard', 'Welcome to Egypt.', 'Arrival in Cairo', 'We meet you at the airport.', 'Accommodation', 'We hold the rooms for 7 days.',
    ])
  })
})

const approved = (pairs: Array<[string, string]>): TranslationItem[] => pairs.map(([source, text]) => ({ source, text, status: 'approved', problem: null }))

describe('the translator', () => {
  it('shows only approved text, keyed by the sentence', () => {
    const tx = translatorFrom([...approved([['Classic  Egypt ', 'Egipto clásico']]), { source: 'Standard', text: 'Estándar', status: 'draft', problem: null }])
    expect(tx('Classic Egypt')).toBe('Egipto clásico')
    expect(tx('Standard')).toBe('Standard')
    expect(sourceHash('Classic  Egypt ')).toBe(sourceHash('Classic Egypt'))
    expect(sourceHash('Classic Egypt!')).not.toBe(sourceHash('Classic Egypt'))
  })

  it('asks again for what fails the check, and keeps what passed', async () => {
    const replies = [
      { items: [{ n: 1, text: '4 noches en Luxor' }, { n: 2, text: 'Hola' }] },
      { items: [{ n: 1, text: '3 noches en Luxor' }, { n: 2, text: '5 noches' }] },
    ]
    let calls = 0
    const model: ModelCall = async () => ({ text: JSON.stringify(replies[calls++]), stopReason: 'end_turn', model: 'm' })
    const out = await draftBatch('es', ['3 nights in Luxor', 'Hello'], model)
    expect(calls).toBe(2)
    expect(out).toEqual([
      { source: '3 nights in Luxor', text: '3 noches en Luxor', problem: null },
      { source: 'Hello', text: 'Hola', problem: null },
    ])
  })

  it('a sentence that never passes is kept as failed, not dropped', async () => {
    const model: ModelCall = async () => ({ text: JSON.stringify({ items: [{ n: 1, text: '4 noches' }] }), stopReason: 'end_turn', model: 'm' })
    const [r] = await draftBatch('es', ['3 nights'], model)
    expect(r.text).toBe('4 noches')
    expect(r.problem).toMatch(/numbers/)
  })
})

/** A db whose customer_translations read returns these rows. */
function db(rows: Array<{ source: string; text: string; status: string }>) {
  const data = rows.map(r => ({ source_hash: sourceHash(r.source), text: r.text, status: r.status, problem: null }))
  const q: Record<string, unknown> = {}
  for (const m of ['select', 'eq']) q[m] = () => q
  q.in = async () => ({ data, error: null })
  return { from: () => q } as never
}

describe('which language the PDF prints in', () => {
  const es = { ...quote, customer_language: 'es' }
  const all: Array<[string, string]> = [
    ['Classic Egypt', 'Egipto clásico'], ['Standard', 'Estándar'], ['Welcome to Egypt.', 'Bienvenidos a Egipto.'],
    ['Arrival in Cairo', 'Llegada a El Cairo'], ['We meet you at the airport.', 'Le recibimos en el aeropuerto.'],
    ['Accommodation', 'Alojamiento'], ['We hold the rooms for 7 days.', 'Reservamos las habitaciones durante 7 días.'],
  ]
  it('English when the quote is in English', async () => {
    expect((await b2cPdfLanguage(db([]), 't', quote, story as never)).language).toBe('en')
  })
  it('English while one sentence is not approved', async () => {
    const rows = all.map(([source, text], i) => ({ source, text, status: i === 3 ? 'draft' : 'approved' }))
    expect((await b2cPdfLanguage(db(rows), 't', es, story as never)).language).toBe('en')
  })
  it('the language once all are approved', async () => {
    const r = await b2cPdfLanguage(db(all.map(([source, text]) => ({ source, text, status: 'approved' }))), 't', es, story as never)
    expect(r.language).toBe('es')
    expect(r.tx('Arrival in Cairo')).toBe('Llegada a El Cairo')
  })

  const text = async (props: Record<string, unknown>) => {
    const pdf = await renderToBuffer(createElement(B2CQuotePDF, { quote, company: { name: 'Atlas' }, story, ...props } as never) as never)
    const dir = mkdtempSync(join(tmpdir(), 'pdf-lang-'))
    writeFileSync(join(dir, 'q.pdf'), pdf)
    try { return execFileSync('pdftotext', [join(dir, 'q.pdf'), '-'], { encoding: 'utf8' }) } catch { return null }
  }
  it('prints the labels, dates and approved text in the language', async () => {
    const tx = translatorFrom(approved(all))
    const es1 = await text({ language: 'es', tx })
    const ja = await text({ language: 'ja' })
    if (es1 === null || ja === null) return // no pdftotext here: rendering did not throw
    expect(es1).toContain('Emitido el 9 de octubre de 2026')
    expect(es1).toContain('Egipto clásico')
    expect(es1).toContain('Llegada a El Cairo')
    expect(es1).toContain('noviembre de 2026')
    expect(es1).toContain('Precio total')
    expect(es1).not.toContain('Total Price')
    expect(ja).toContain('2026年11月1日')
  })
})

describe('the format the AI is asked for', () => {
  it('uses nothing structured output refuses (number, length or count limits)', async () => {
    const { draftBatch } = await import('@/lib/customer-language/translations')
    let schema: unknown = null
    await draftBatch('es', ['Day 1', 'Cairo'], async req => {
      schema = req.schema
      return { text: JSON.stringify({ items: [{ n: 1, text: 'Día 1' }, { n: 2, text: 'El Cairo' }, { n: 9, text: 'x' }] }), stopReason: 'end_turn', model: 'm' }
    })
    expect(JSON.stringify(schema)).not.toMatch(/"(minimum|maximum|exclusiveMinimum|exclusiveMaximum|multipleOf|minLength|maxLength)"/)
  })
})

describe('stage C: Portuguese, Dutch, Russian', () => {
  it('a client’s saved language finds them', () => {
    expect(['Portuguese', 'português', 'Dutch', 'nl', 'Russian', 'Русский'].map(languageFromPreferred)).toEqual(['pt', 'pt', 'nl', 'nl', 'ru', 'ru'])
  })

  it('the fact check reads Russian dates in a sentence, and still catches a changed day', async () => {
    const { checkCustomerTranslation } = await import('@/lib/customer-language/check')
    expect(checkCustomerTranslation('Pickup on Wednesday 15 January at 09:00', 'Встреча в среду, 15 января, в 09:00', 'ru')).toEqual([])
    expect(checkCustomerTranslation('We sail in May, back by Friday', 'Отплываем в мае, вернёмся до пятницы', 'ru')).toEqual([])
    expect(checkCustomerTranslation('Pickup on Wednesday', 'Встреча в четверг', 'ru')).toHaveLength(1)
    expect(checkCustomerTranslation('Starts 3 March', 'Início em 3 de março', 'pt')).toEqual([])
    expect(checkCustomerTranslation('Friday 2 October', 'Donderdag 2 oktober', 'nl')).toHaveLength(1)
  })

  it('prices in each one’s own style', async () => {
    const { moneyIn } = await import('@/lib/customer-language/money')
    const norm = (s: string) => s.replace(/[  ]/g, ' ')
    // The sign first in Portuguese and Dutch, after the number in Russian.
    expect(norm(moneyIn('pt')(1250, 'EUR'))).toMatch(/^\p{Sc} 1\.250,00$/u)
    expect(norm(moneyIn('nl')(1250, 'EUR'))).toMatch(/^\p{Sc} 1\.250,00$/u)
    expect(norm(moneyIn('ru')(1250, 'EUR'))).toMatch(/^1 250,00 \p{Sc}$/u)
  })
})

describe('stage C part 2: Chinese and Korean', () => {
  it('a client’s saved language finds them', () => {
    expect(['Chinese', '中文', 'zh', 'Korean', '한국어'].map(languageFromPreferred)).toEqual(['zh', 'zh', 'zh', 'ko', 'ko'])
  })

  it('the fact check reads numbered months and days, and still catches a changed one', async () => {
    const { checkCustomerTranslation } = await import('@/lib/customer-language/check')
    expect(checkCustomerTranslation('Pickup on Wednesday 15 January at 09:00', '1月15日（星期三）09:00接您', 'zh')).toEqual([])
    expect(checkCustomerTranslation('Back by Friday', '周五前返回', 'zh')).toEqual([])
    expect(checkCustomerTranslation('Starts 3 March', '4月3日开始', 'zh')).toHaveLength(1)
    expect(checkCustomerTranslation('Pickup on Wednesday 15 January at 09:00', '1월 15일 수요일 09:00에 픽업합니다', 'ko')).toEqual([])
    expect(checkCustomerTranslation('Pickup on Wednesday', '목요일에 픽업합니다', 'ko')).toHaveLength(1)
    // 월요일 is Monday, not a month.
    expect(checkCustomerTranslation('Pickup on Monday', '월요일에 픽업합니다', 'ko')).toEqual([])
  })

  it('the quote PDF uses Noto Sans SC and KR for them, and prints their text', async () => {
    const { quotePdfFont, QUOTE_PDF_FONT } = await import('@/lib/pdf/quote-fonts')
    // Each falls back on the other, so a Korean name prints on a Chinese quote.
    expect([quotePdfFont('zh'), quotePdfFont('ko'), quotePdfFont('ja'), quotePdfFont(null)])
      .toEqual([['NotoSansSC', 'NotoSansKR', QUOTE_PDF_FONT], ['NotoSansKR', 'NotoSansSC', QUOTE_PDF_FONT], QUOTE_PDF_FONT, QUOTE_PDF_FONT])
    const { createElement } = await import('react')
    const { renderToBuffer } = await import('@react-pdf/renderer')
    const { default: B2CQuotePDF } = await import('@/components/pdf/B2CQuotePDF')
    const { execFileSync } = await import('node:child_process')
    const { mkdtempSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const quote = {
      id: 'q1', quote_number: 'Q-1', tier: 'standard', currency: 'EUR', num_travelers: 2, selling_price: 3000,
      price_per_person: 1500, created_at: '2026-10-09', valid_until: null,
      clients: { full_name: '김민준', email: 'k@example.com' },
      itineraries: { id: 'i1', trip_name: '尼罗河之旅', start_date: null, end_date: null, total_days: 6 },
    }
    for (const language of ['zh', 'ko'] as const) {
      const pdf = await renderToBuffer(createElement(B2CQuotePDF, { quote, company: { name: 'Atlas' }, language } as never) as never)
      const dir = mkdtempSync(join(tmpdir(), 'quote-cjk-'))
      writeFileSync(join(dir, 'q.pdf'), pdf)
      let text: string
      try { text = execFileSync('pdftotext', [join(dir, 'q.pdf'), '-'], { encoding: 'utf8' }) } catch { continue }
      expect(text).toContain('김민준')
      expect(text).toContain(language === 'zh' ? '报价' : '견적')
    }
  }, 60_000)
})
