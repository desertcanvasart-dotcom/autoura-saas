import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import '@/lib/customer-language/document-language-server'
import { confirmationEmail, confirmationText } from '@/lib/bookings/confirmation-message'
import { buildPickupMessage } from '@/lib/notify/pickup-message'
import { buildClientDayMessage } from '@/lib/bookings/client-day-message'
import { bookingMessageWords } from '@/lib/customer-language/booking-message-words'

const booking = {
  booking_number: 'BK-1', trip_name: 'Nile week', start_date: '2027-04-01', end_date: '2027-04-08', num_travelers: 3, currency: 'EUR',
  total_amount: 3000, total_paid: 600, balance_due: 2400, deposit_amount: 900, payment_deadline: '2027-03-01',
  clients: { full_name: 'Ana Ejemplo', email: 'ana@example.com' },
  itineraries: { num_adults: 2, num_children: 1, child_ages: [7] },
}

describe('booking messages in Spanish', () => {
  it('confirms a booking with no English left', () => {
    const text = confirmationText(booking, 'Acme', 'es')
    for (const phrase of ['Estimado/a Ana Ejemplo:', 'su reserva está confirmada', 'Saldo pendiente', '2 adultos, 1 niño (7)', 'El equipo de Acme']) {
      expect(text).toContain(phrase)
    }
    expect(text).not.toMatch(/Booking|Dear|Total paid|Balance|Travellers|adults/)
    const mail = confirmationEmail(booking, 'Acme', 'es')
    expect(mail.subject).toBe('Reserva confirmada: BK-1 · Nile week')
    expect(mail.html).not.toMatch(/Dear|your booking|look forward/)
  })

  it('writes the pickup and the day in Spanish', () => {
    const pickup = buildPickupMessage({ language: 'es', clientName: 'Ana Ejemplo', date: '2027-04-02', dayNumber: 2, tripName: 'Nile week', guide: { name: 'Ali' } })
    expect(pickup).toContain('Hola, Ana:')
    expect(pickup).toContain('viernes, 2 de abril (día 2 de Nile week)')
    expect(pickup).toContain('Hora de recogida: por confirmar')
    expect(pickup).not.toMatch(/Hello|Pickup|Your guide|team/)

    const day = buildClientDayMessage({
      language: 'es', date: '2027-04-02', isTomorrow: true,
      lines: [{ id: 'a', status: 'confirmed', service_date: '2027-04-02', service_time: '09:00', service_description: null, supplier_type: 'transport', pickup_location: 'Hotel', dropoff_location: null, assigned_vehicle_plate: 'ABC 1', assigned_guide_name: null, assigned_guide_phone: null, driver_note: null }],
    })
    expect(day).toContain('Traslado')
    expect(day).toContain('Recogida: Hotel')
    expect(day).not.toMatch(/Hello|Pickup|Car:|wonderful/)
  })

  it('has a Spanish subject and banner for every kind of reminder', () => {
    const ES_REMINDER = bookingMessageWords('es')!.reminder
    for (const kind of ['upcoming', 'due', 'overdue', 'second', 'final', 'generic'] as const) {
      expect(ES_REMINDER.subject(kind, 'INV-1', 3)).toContain('INV-1')
      expect(ES_REMINDER.banner(kind, 3)).toBeTruthy()
    }
    expect(ES_REMINDER.banner('overdue', 1)).toContain('1 día de retraso')
  })

  // Without the server import, the party line and footer come out in English.
  it('every sender loads the Spanish wording', () => {
    for (const route of [
      'bookings/[id]/send-confirmation', 'bookings/[id]/client-day-message', 'invoices/[id]/reminder', 'invoices/reminders',
      'whatsapp/send-status', 'whatsapp/send-pickup', 'cron/send-reminders',
    ]) {
      expect(readFileSync(`app/api/${route}/route.ts`, 'utf8'), route).toContain("customer-language/document-language-server'")
    }
  })
})
