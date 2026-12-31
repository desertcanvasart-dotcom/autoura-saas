import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { paymentReminderMail, storedSentence, type ReminderFacts } from '@/lib/customer-language/document-words'
import { registerPack } from '@/lib/customer-language/packs'

const facts: ReminderFacts = {
  number: 'INV-2', name: 'Ana Ejemplo', currency: 'USD', total: 1000, paid: 250.5, balance: 749.5,
  dueDate: '2026-12-20', daysOverdue: 1, company: 'Demo Travel',
}
const plain = (s: string) => s.replace(/\u00a0/g, ' ')

describe('what the app writes on an invoice, for a Spanish-speaking client', () => {
  beforeAll(() => registerPack('es', JSON.parse(readFileSync(join(__dirname, '../../public/locales/es/documents.json'), 'utf8'))))

  it('says the lines the invoice form fills in', () => {
    expect(storedSentence('Tour Package - ITN-1', 'es')).toBe('Paquete de viaje - ITN-1')
    expect(storedSentence('Booking Deposit (30%) - Tour Package - ITN-1', 'es')).toBe('Depósito de reserva (30 %) - Paquete de viaje - ITN-1')
    expect(storedSentence('Final Balance - Tour Package - ITN-1', 'es')).toBe('Saldo final - Paquete de viaje - ITN-1')
    expect(storedSentence('Related Deposit Invoice: INV-1', 'es')).toBe('Factura de depósito relacionada: INV-1')
    expect(storedSentence('Final touches - my own words', 'es')).toBe('Final touches - my own words')
  })

  it('writes the payment reminder in Spanish, in the invoice currency', () => {
    const { subject, body } = paymentReminderMail(facts, 'es')
    expect(subject).toBe('Recordatorio de pago: INV-2')
    expect(plain(body)).toContain('la factura INV-2, con 749,50 US$ pendientes, venció hace 1 día.')
    expect(body).toContain('Vencimiento: 20 de diciembre de 2026')
    expect(body).not.toMatch(/\{\w+\}/)
    expect(paymentReminderMail({ ...facts, daysOverdue: 0, dueDate: null }, 'es').body).toContain('vence próximamente')
  })

  it('keeps the English letter as it was', () => {
    const { subject, body } = paymentReminderMail({ ...facts, daysOverdue: 11 }, 'en')
    expect(subject).toBe('Payment Reminder: INV-2')
    expect(body).toContain('This is a friendly reminder that invoice INV-2 for $749.50 is 11 days overdue.')
  })
})
