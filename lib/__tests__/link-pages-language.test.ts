// Guides, drivers and suppliers have no login: what the office sends them, and
// the page it links to, are in the sender's language.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { bellText } from '@/lib/bell-words'
import { linkIn } from '@/lib/i18n/core'
import { letterWords } from '@/lib/i18n/server'
import { buildAssignmentMessage } from '@/lib/notify/assignment-message'
import { buildPortalLinkMessage } from '@/lib/supplier-portal'
import { buildServiceCancelMessage, buildServiceRequestMessage, requestEmailHtml, requestEmailSubject } from '@/lib/supplier-reply-link'

const read = (f: string) => readFileSync(f, 'utf8')
const ask = {
  supplierName: 'Ahmed Cars', agency: 'Demo Travel', service: 'Transfer', serviceDate: '2027-01-02', serviceTime: '14:30:00',
  pickup: 'CAI T2', guests: 2, replyHours: 1, assign: 'car' as const, url: 'https://x.test/reply/abc?lang=es',
}

describe('messages to a guide, driver or supplier', () => {
  it('are in the sender’s language', async () => {
    const es = await letterWords('es')
    const request = buildServiceRequestMessage(ask, es)
    expect(request).toContain('Hola, Ahmed:')
    expect(request).toContain('🧾 Traslado')
    expect(request).toContain('2 ene 2027 a las 14:30')
    expect(request).toContain('en el plazo de 1 hora')
    expect(buildServiceRequestMessage({ ...ask, replyHours: 4 }, es)).toContain('en el plazo de 4 horas')
    expect(buildServiceCancelMessage(ask, es)).toContain('La solicitud de reserva de Demo Travel (Traslado, sáb, 2 ene 2027 a las 14:30) ya no hace falta.')
    expect(requestEmailSubject('Transfer', '2027-01-02', true, es)).toMatch(/^Recordatorio: solicitud de reserva: Traslado — sáb, 2 ene/)
    expect(requestEmailHtml(request, ask.url, es)).toContain('Responder aquí con un toque')
    expect(buildPortalLinkMessage({ supplierName: 'Ahmed Cars', agency: 'Demo Travel', url: 'u' }, es)).toContain('reservas de Demo Travel')
    const job = buildAssignmentMessage({ name: 'Ahmed Hassan', agency: 'Demo Travel', startDate: '2027-01-02', travelers: 2, url: 'u' }, es)
    expect(job).toContain('Nuevo servicio de Demo Travel:')
    expect(job).toContain('👥 Personas: 2')
  })

  it('English reads as it always did', async () => {
    const en = await letterWords('xx')
    expect(en.language).toBe('en')
    expect(buildServiceCancelMessage(ask, en)).toBe('Hello Ahmed,\n\nThe booking request from Demo Travel for Transfer on Sat, 2 Jan 2027 at 14:30 is no longer needed — please release it.\nThank you, and sorry for the change.')
    expect(buildServiceRequestMessage(ask)).toContain('Please answer within 1 hour with one tap on this link (no login). You can name the car (plate) there too.')
    expect(requestEmailSubject('day_tour sedan', '2027-01-02', true)).toBe('Reminder: Booking request: Day tour sedan — Sat, 2 Jan 2027')
    expect(buildPortalLinkMessage({ url: 'u' })).toContain('Hello there,')
  })

  it('the link opens its page in that language', () => {
    expect(linkIn('https://x.test/reply/abc', 'es')).toBe('https://x.test/reply/abc?lang=es')
    expect(linkIn('https://x.test/reply/abc', 'en')).toBe('https://x.test/reply/abc')
    const shell = read('app/ClientShell.tsx')
    for (const p of ['/staff/', '/reply/', '/supplier/', '/supplier-login', '/supplier-home', '/cash/']) {
      expect(shell.match(/STAFF_PREFIXES = \[(.*?)\]/)![1], p).toContain(`'${p}'`)
    }
  })

  it('and each of those pages offers English', () => {
    for (const f of ['app/staff/[token]/page.tsx', 'app/reply/[token]/page.tsx', 'app/supplier/[token]/page.tsx', 'app/supplier-home/page.tsx', 'app/supplier-login/page.tsx', 'app/cash/[token]/CashForm.tsx']) {
      expect(read(f), f).toContain('<LinkLanguage')
    }
  })
})

it('a driver’s tap reaches the office in the reader’s language', async () => {
  const es = { ...(await letterWords('es')), locale: 'es-ES' }
  expect(bellText('Ahmed — Arrived', es)).toBe('Ahmed — Ha llegado')
  expect(bellText('Ahmed — something else', es)).toBe('Ahmed — something else')
})

// The owner's choice: "tú" for the company's own team, "usted" for everybody outside it.
it('speaks to suppliers, guides and drivers with usted in Spanish', async () => {
  const { t } = await letterWords('es')
  const own = Object.keys(JSON.parse(read('public/locales/es/link-pages.json')))
  // Said on the same pages, kept in other lists. What the office reads too addresses nobody.
  const shared = [
    'Add what you paid', 'Choose the currency you paid in.', 'Given to you', 'Left with you', 'Owed to you', 'Take this payment back?', 'Sign in',
    'It could not be removed. Try again.', 'It could not be saved. Try again.', 'That is a lot of payments: send the rest to the office.',
    'Keep this link to yourself: anyone with it can add payments to your cash. The office checks every one.',
    'This link does not work any more. Ask the office for a new one.',
    '{name}, this is your trip cash for {trip}. Add what you pay here, with a photo of the receipt:',
    'Give the amount paid.', 'Give the day it was paid.', 'Say what it was for.', 'It did not work. Try again.', 'No connection. Try again.',
    'Use a photo (JPEG, PNG, WEBP) or a PDF.', 'No file selected.', 'Choose a date', 'Could not save — please try again', 'Choose a day within the next year',
    'The file contents do not match its format. Please try a different file.',
  ]
  const informal = /(?<![\p{L}])(tú|tus?|ti|te|contigo|has|eres|estás|puedes|quieres|elige|añade|escribe|usa|prueba|indica|envía|inténtalo|pide|inicia|vuelve|sube|abre|pulsa|haz|marca|guarda|responde|sigue|espera|quita|lee|deja|ignora|disculpa|ponte|únete|trabajas|pagaste|compartas)(?![\p{L}])/iu
  const list = JSON.parse(read('public/locales/es/link-pages.json')) as Record<string, string | { one: string; other: string }>
  const said = [...own.flatMap(k => typeof list[k] === 'string' ? [list[k] as string] : Object.values(list[k])), ...shared.map(k => t(k))]
  expect(said.filter(text => informal.test(text))).toEqual([])
  expect(shared.filter(k => t(k) === k)).toEqual([])
})
