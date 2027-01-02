import { describe, it, expect } from 'vitest'
import { bellMessage, bellText } from '@/lib/bell-words'
import { serverWords } from '@/lib/i18n/server'
import { ENGLISH } from '@/lib/i18n/core'
import { handBackText } from '@/lib/agents/runtime/bell'
import { alertCopy } from '@/lib/publish/sync/alerts'
import { expiredBell, reminderBell } from '@/lib/bookings/service-booking-deadlines'
import { supplierPayBell } from '@/lib/supplier-payments-morning'
import { morningBell } from '@/lib/trip-check/morning'
import { taskFields as pastClientTask } from '@/lib/past-clients-tasks'
import { chatPhoneText } from '@/lib/whatsapp-phone'
import { failureReason } from '@/lib/whatsapp-outbound'

// Alerts are stored in English and said in the reader's language where they
// are shown or sent. The samples come from the code that writes them, so a
// reworded alert fails here instead of quietly staying English.

const es = { ...(await serverWords('es')), locale: 'es-ES' }
const en = { ...ENGLISH, locale: 'en-GB' }
const say = (text: string) => bellText(text, es)

describe('alerts in Spanish', () => {
  it('keeps names and numbers, and the more exact pattern wins', () => {
    expect(say('New WhatsApp message from supplier Nile Cars')).toBe('Nuevo mensaje de WhatsApp del proveedor Nile Cars')
    expect(say('Ana accepted quote Q-7: booked as BK-9')).toBe('Ana ha aceptado el presupuesto Q-7: reservado como BK-9')
    expect(say('Ana accepted quote Q-7')).toBe('Ana ha aceptado el presupuesto Q-7')
    expect(say('3 open tasks from Sales')).toBe('3 tareas abiertas de Sales')
  })

  it('says a task inside an alert, and dates the reader\'s way', () => {
    expect(say('New task: Follow up Ana')).toBe('Nueva tarea: Hacer seguimiento de Ana')
    expect(say('Your task "Call the hotel" is due tomorrow (Tue, Jan 5). Please complete it soon.')).toBe('Tu tarea «Call the hotel» vence mañana (5 ene). Complétala pronto.')
    expect(say('Answer by Friday 14:30. After that, WhatsApp only takes an approved template.')).toContain('viernes, 14:30')
    expect(say('Nile Cars is not available on 2027-02-03')).toBe('Nile Cars no está disponible el 3 feb 2027')
  })

  it('someone with no phone number is said in the reader\'s language too', () => {
    const nobody = chatPhoneText('EG.1349abc')
    expect(say(`New WhatsApp message from ${nobody}`)).toBe('Nuevo mensaje de WhatsApp de Número no compartido')
    expect(bellText(`New WhatsApp message from ${nobody}`, en)).toBe('New WhatsApp message from No phone number shared')
  })

  it('leaves what people wrote, and what it does not know, as it is', () => {
    for (const type of ['whatsapp_new_message', 'new_email', 'website_chat', 'traveller_report']) {
      expect(bellMessage('It was lovely', type, es)).toBe('It was lovely')
    }
    expect(bellMessage('📎 Attachment', 'whatsapp_new_message', es)).toBe('📎 Archivo adjunto')
    expect(say('Something nobody translated')).toBe('Something nobody translated')
    expect(bellText(null, es)).toBe('')
  })

  const line = { supplier_name: 'Nile Cars', service_description: 'Airport pickup', supplier_type: 'transport', reply_deadline: '2027-01-05T12:00:00Z' }
  const now = new Date('2027-01-05T10:30:00Z')
  const check = (type: string, detail: Record<string, unknown>, state = 'due') => ({ type, state, detail, href: '' }) as never
  const pay = { bookingNumber: 'BK-1', supplierName: 'Nile Cars', currency: 'EUR', state: 'due' }
  const samples: Array<[string, { title: string; message: string }]> = [
    ['the supplier reminder', reminderBell(line, now)],
    ['the supplier who did not answer', expiredBell(line, null, 'EUR')],
    ['the next supplier', expiredBell(line, { id: 's', name: 'Delta Cars', cost: null } as never, 'EUR')],
    ['the website behind', alertCopy({ kind: 'problem', status: 'lagging', tenantId: 't' } as never)],
    ['the website back', alertCopy({ kind: 'recovered', status: 'ok', tenantId: 't' } as never)],
    ['the morning payments', supplierPayBell([{ ...pay, next: { on: '2027-01-02', amount: 1250 } }, { ...pay, next: { on: '2027-01-06', amount: 90 } }], '2027-01-04')!],
    ['the morning trip check', morningBell([
      { bookingId: 'b', label: 'Nile trip, BK-1', news: [check('no_guide', {}, 'late'), check('stay_not_asked', { count: 2 }), check('car_not_asked', { count: 1 })] },
      { bookingId: 'c', label: 'BK-2', news: [check('travellers_missing', { entered: 0 })] },
    ])],
    ['a past client', { title: `New task: ${pastClientTask({ name: 'Ana', reason: 'trip', since: '2026-12-01', due_on: '2027-01-01' } as never).title}`, message: String(pastClientTask({ name: 'Ana', reason: 'trip', since: '2026-12-01', due_on: '2027-01-01' } as never).description).split('\n')[0] }],
    ['a message not delivered', { title: 'WhatsApp to +34 600 was not delivered', message: `"Hola…" — ${failureReason('63016', null)}` }],
  ]
  it.each(samples)('%s: every line', (_name, { title, message }) => {
    for (const text of [title, ...message.split('\n')]) {
      expect(say(text), text).not.toBe(text)
      expect(say(text)).not.toMatch(/\b(the|not|yet|due|overdue|asked|more|and|left|guide)\b/i)
      // With no list, the pattern gives back the sentence it was read from.
      // (An amount is written the reader's way: 1,250 EUR.)
      expect(bellText(text, en).replace(/([\d,]+) (EUR)/, '$2 $1')).toBe(text)
    }
  })

  it('an agent\'s hand-back says the title and keeps its reason', () => {
    const { title, message } = handBackText('Nour', 'Answer Ana', 'I could not find the price')
    expect(say(title)).toBe('Nour ha devuelto: Responder a Ana')
    expect(bellMessage(message, 'agent_handback', es)).toBe('I could not find the price')
  })
})
