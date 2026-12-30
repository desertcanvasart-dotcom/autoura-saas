import { describe, expect, it } from 'vitest'
import { DOCUMENT_WORDS_EN, documentText, storedSentence } from '@/lib/customer-language/document-words'
import '@/lib/customer-language/document-language-server'
import { MESSAGE_WORDS_EN } from '@/lib/customer-language/document-message-words'
import { packFor } from '@/lib/customer-language/packs'
import { documentLanguage } from '@/lib/customer-language/document-language'
import { generateInvoicePDF } from '@/lib/invoice-pdf-generator'
import { generateReceiptPDF } from '@/lib/receipt-pdf-generator'
import { cancellationLines, contractPrice, defaultContractTerms, governingLawNote, paymentTermsText, sanitizeContractEdits, standardTerms } from '@/lib/contract-terms'
import { CONTRACT_WORDS_EN, contractPartyText } from '@/lib/customer-language/contract-words'
import { generateContractPDF } from '@/lib/contract-pdf-generator'

const invoice = {
  id: 'i1', invoice_number: 'INV-TEST-1', invoice_type: 'deposit' as const, deposit_percent: 20, parent_invoice_id: null,
  client_name: 'Ana Ejemplo', client_email: 'ana@example.com',
  line_items: [{ description: 'Booking Deposit (20%) - Tour Package', quantity: 1, unit_price: 2400, amount: 2400 }],
  subtotal: 2400, tax_rate: 0, tax_amount: 0, discount_amount: 0, total_amount: 2400, currency: 'EUR',
  amount_paid: 400, balance_due: 2000, status: 'sent', issue_date: '2026-03-05', due_date: '2026-03-19',
  notes: 'Typed by a person', payment_terms: 'Payment due within 14 days', payment_instructions: null,
}
const receipt = {
  receiptNumber: 'RCP-1', invoiceNumber: 'INV-TEST-1', clientName: 'Ana Ejemplo', clientEmail: '', paymentDate: '2026-03-06',
  paymentMethod: 'bank_transfer', amount: 2400, currency: 'EUR', transactionRef: 'T-1', notes: null,
}
/** The words drawn on the page, as jsPDF wrote them. */
const textOf = (pdf: { output: () => string }) =>
  [...pdf.output().matchAll(/\((?:\\.|[^\\)])*\) Tj/g)].map(m => m[0].slice(1, -4).replace(/\\(.)/g, '$1')).join('\n')

describe('invoice and receipt wording', () => {
  it('Spanish has every phrase English has, with the same placeholders', () => {
    const en = { ...DOCUMENT_WORDS_EN, ...MESSAGE_WORDS_EN }
    const es = packFor('es')!.document as unknown as typeof en
    for (const [key, value] of Object.entries(en)) {
      const own = es[key as keyof typeof es]
      expect(own, key).toBeDefined()
      if (typeof value === 'string') {
        expect(String(own).match(/\{\w+\}/g)?.sort() ?? [], key).toEqual(value.match(/\{\w+\}/g)?.sort() ?? [])
      }
    }
  })

  it('a language without document words gets the whole document in English', () => {
    expect(documentText('fr').language).toBe('en')
    expect(documentText('fr').money(1000, 'EUR')).toBe(documentText('en').money(1000, 'EUR'))
  })

  it('says the sentences the app saved in Spanish, and leaves typed ones alone', () => {
    expect(storedSentence('Booking Deposit (30%) - Tour Package', 'es')).toBe('Depósito de reserva (30 %) - Paquete de viaje')
    const total = `${String.fromCharCode(0x20ac)}3,000.00`
    expect(storedSentence(`Final Balance - Nile week (Total: ${total} minus 10% deposit)`, 'es')).toBe('Saldo final - Nile week')
    expect(storedSentence(paymentTermsText(20, { operatingCountry: 'Egypt' }), 'es')).toContain('a la llegada a Egipto')
    expect(storedSentence(paymentTermsText(20, {}), 'es')).toContain('antes del inicio del viaje')
    expect(storedSentence('Pay me in March', 'es')).toBe('Pay me in March')
    expect(storedSentence('Payment due within 14 days', 'en')).toBe('Payment due within 14 days')
  })

  it('writes a Spanish invoice with no English labels left', () => {
    const text = textOf(generateInvoicePDF(invoice, { name: 'Acme Travel', taxNumber: 'B-1' }, null, 'es'))
    for (const phrase of ['FACTURA DE DEPÓSITO', 'Facturar a:', 'Vencimiento:', 'ENVIADA', 'Pago en un plazo de 14 días', '¡Gracias por elegir Acme Travel!', 'Typed by a person']) {
      expect(text).toContain(phrase)
    }
    expect(text).not.toMatch(/Invoice|Bill To|Due Date|Subtotal:\nTax|Thank you|Notes\b|Tax No/)
  })

  it('writes English as before when no language is given', () => {
    const text = textOf(generateInvoicePDF(invoice, { name: 'Acme Travel' }))
    for (const phrase of ['DEPOSIT INVOICE', 'Bill To:', 'SENT', 'Thank you for choosing Acme Travel!']) expect(text).toContain(phrase)
  })

  it('writes a Spanish receipt', () => {
    const text = textOf(generateReceiptPDF(receipt, invoice, { name: 'Acme Travel' }, null, 'es'))
    for (const phrase of ['Recibido de:', 'Forma de pago: Transferencia bancaria', 'IMPORTE RECIBIDO', '¡Gracias por su pago!']) expect(text).toContain(phrase)
    expect(text).not.toMatch(/Received From|Payment Method|Thank you/)
  })
})

describe('the contract', () => {
  const settings = { operatingCountry: 'Egypt', governingLaw: 'Egyptian law', depositPercent: 20 }

  it('has the same clauses in Spanish as in English', () => {
    const en = defaultContractTerms(settings)
    const es = defaultContractTerms(settings, 'es')
    expect(es.inclusions).toHaveLength(en.inclusions.length)
    expect(es.exclusions).toHaveLength(en.exclusions.length)
    expect(cancellationLines(es, 'es')).toHaveLength(cancellationLines(en).length)
    expect(standardTerms('Acme', settings, 'es').map(t => t.text.length)).toEqual(standardTerms('Acme', settings).map(t => t.text.length))
    expect(governingLawNote(settings, 'es')).toContain('la legislación egipcia')
    expect(es.paymentTerms).toContain('a la llegada a Egipto')
    const own = Object.keys(packFor('es')!.contract).filter(k => k !== 'party')
    expect(own.sort()).toEqual(Object.keys(CONTRACT_WORDS_EN).filter(k => k !== 'locale').sort())
  })

  it('writes the party and the price the Spanish way', () => {
    expect(contractPartyText({ num_adults: 2, num_children: 1, child_ages: [7] }, 'es')).toBe('2 adultos, 1 niño (7)')
    expect(contractPrice(null, 'EUR', 'es')).toBe('Por confirmar')
    expect(sanitizeContractEdits({ language: 'es' }).language).toBe('es')
    expect(sanitizeContractEdits({ language: 'xx' }).language).toBeUndefined()
  })

  it('writes a Spanish PDF with no English headings left', async () => {
    const pdf = await generateContractPDF({
      company: { name: 'Acme Travel' }, contractNumber: 'TC-1', contractDate: '2026-03-05', clientName: 'Ana Ejemplo',
      numTravelers: 2, tourName: 'Nile week', startDate: '2026-04-01', endDate: '2026-04-08', destinations: 'Cairo, Luxor',
      totalCost: 2400, currency: 'EUR', settings, language: 'es',
    })
    const text = textOf({ output: () => Buffer.from(pdf).toString('latin1') })
    for (const phrase of ['PARTES', 'Prestador del servicio', 'CONDICIONES ECONÓMICAS', 'POLÍTICA DE CANCELACIÓN', 'FIRMAS']) expect(text).toContain(phrase)
    expect(text).not.toMatch(/Service Provider|Cancell|Signature|Total price|Dated|Travelers/)
  })
})

describe('which language a document is written in', () => {
  const db = (rows: Record<string, unknown>) => ({
    from: (table: string) => {
      const q = { select: () => q, eq: () => q, not: () => q, order: () => q, limit: () => q, maybeSingle: async () => ({ data: rows[table] ?? null }) }
      return q
    },
  }) as never

  it("follows the trip's quote, then the client card, else English", async () => {
    expect(await documentLanguage(db({ b2c_quotes: { customer_language: 'es' } }), 't', { itineraryId: 'x' })).toBe('es')
    expect(await documentLanguage(db({ clients: { preferred_language: 'Spanish' } }), 't', { clientId: 'c' })).toBe('es')
    expect(await documentLanguage(db({}), 't', { clientId: 'c' })).toBe('en')
    expect(await documentLanguage({} as never, 't', { clientId: 'c' })).toBe('en')
  })
})
