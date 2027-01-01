// What the server answers, in the reader's language (lib/i18n/server-messages.ts).
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { pastTripProblem } from '@/lib/bookings/past-trip'
import { describeCapacityProblems } from '@/lib/capacity/booking-capacity'
import { noTemplateMessage, stoppedMessage } from '@/lib/whatsapp-rules'
import { serverWords } from '@/lib/i18n/server'
import { SERVER_MESSAGES } from '@/lib/i18n/server-messages'

const read = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  const path = join(dir, e.name)
  if (e.isDirectory()) return e.name === '__tests__' || e.name === 'i18n' ? [] : read(path)
  return /\.tsx?$/.test(e.name) ? [readFileSync(path, 'utf8')] : []
})
/** Text as it is read: pieces joined, quotes unescaped, one space. */
const plain = (code: string) => code
  .replace(/(['`])\s*\+\s*\n\s*\1/g, '').replace(/(['`])\s*\+\s*\n\s*(['`])/g, '')
  .replace(/\\(['"`])/g, '$1').replace(/\\u2019/g, '’').replace(/\s+/g, ' ')

const ambiguityGuide = '2 English senior guide rates apply to day 3 (Cairo) at different prices (Ahmed, Mona). Keep one in Rates → Guides.'

/** A choice inside a sentence, "day${n === 1 ? '' : 's'}", read both ways. */
const choose = (code: string, which: 1 | 2): string => {
  let text = code
  for (let round = 0; round < 3; round++) {
    text = text.replace(/\$\{[^{}`]*?\? ?(?:'((?:[^'\\])*)'|`([^`]*)`|"([^"]*)") : (?:'((?:[^'\\])*)'|`([^`]*)`)\}/g,
      (_all, a, b, c, d, e) => (which === 1 ? a ?? b ?? c : d ?? e) ?? '')
  }
  return text
}
// Put together from several constants, so their words are never in one piece.
const IN_PIECES: readonly string[] = [
  'Cannot delete this {kind} — it has {what} linked. Remove or reassign those first so no records are lost. Or set the guide to inactive instead.',
  '{count} booking(s) and {rest}',
  'The trip\'s first day, {day}, is in the past. Correct the trip\'s dates first.',
  'A {state} invoice cannot be disputed',
  'Cannot match an invoice with status \'{state}\'',
  'Cannot unmatch an invoice with status \'{state}\'',
  'Failed to delete {what}. The tour itself was kept and nothing was removed.',
  'Failed to delete {what}. The tour itself was kept; its {list} were already removed.',
  'No hotel price for the night of day {day}. Add it in {page}.',
  'No cruise price for the night of day {day}. Add it in {page}.',
  '{count} {name} guide rates apply to day {day} at different prices ({list}). Keep one in Rates → Guides.',
  'No {name} guide full-day rate for the THROUGHOUT mode ({city}, or all cities). Add one with Guide Mode = Throughout in Rates → Guides — Spot rates are not used for a throughout guide.',
  'No {name} guide full-day rate for the THROUGHOUT mode. Add one with Guide Mode = Throughout in Rates → Guides — Spot rates are not used for a throughout guide.',
  'No {name} guide "Meet & Assist" rate for the throughout guide\'s non-sightseeing days. Add a meet_greet duration row with Guide Mode = Throughout in Rates → Guides.',
  'No {level} arrival rate for {code}. Add it in Rates → Airport Services.',
  'The hotel this line was priced from is no longer on file (deleted or inactive). Re-pick it in the pricing grid.',
  'The cruise this line was priced from is no longer on file (deleted or inactive). Re-pick it in the pricing grid.',
]

describe('server messages', () => {
  it('each is still said by the server', () => {
    const code = plain([...read('app/api'), ...read('lib')].join('\n'))
    const source = [code, choose(code, 1), choose(code, 2)].join('\n')
    const gone = SERVER_MESSAGES.filter(text => !IN_PIECES.includes(text)
      && !text.split(/\{\w+\}/).map(part => part.replace(/\s+/g, ' ')).filter(part => part.trim().length > 3).every(part => source.includes(part)))
    expect(gone).toEqual([])
  })

  it('has enough fixed words to be told from what a company typed', () => {
    expect(SERVER_MESSAGES.filter(text => text.includes('{') && text.replace(/\{\w+\}/g, '').replace(/[^A-Za-z]/g, '').length < 3)).toEqual([])
  })

  it('a name or figure inside the sentence is kept', async () => {
    const { t } = await serverWords('es')
    expect(t('A department named "Nile & Co" already exists')).toBe('Ya existe un departamento llamado «Nile & Co»')
    expect(t('Hotel Demo has rate periods, but none covers 2027-03-05. Add a period for that date in Rates → Hotels.'))
      .toBe('Hotel Demo tiene periodos de tarifa, pero ninguno cubre 5 mar 2027. Añade un periodo para esa fecha en Tarifas → Hoteles.')
    expect(t('The Capacity Calendar is closed on 5 Jan (Eid); full on 6 Jan (3 of 3 groups).'))
      .toBe('En el calendario de capacidad: cerrado el 5 ene (Eid); completo el 6 ene (3 de 3 grupos).')
    expect(t('Cannot delete a partner with 2 booking(s). Deactivate instead.')).toBe('No se puede eliminar un colaborador con 2 reserva(s). Desactívalo.')
  })

  it('what the app’s own checks answer comes out whole', async () => {
    const { t } = await serverWords('es')
    const said = [
      pastTripProblem('2026-01-05', '2027-01-01'),
      describeCapacityProblems([{ date: '2027-01-05', why: 'full', booked: 3, max: 3 } as never]),
      noTemplateMessage('They have not written to your WhatsApp in the last 24 hours, so WhatsApp delivers only an approved template', 'Quote ready'),
      stoppedMessage('2027-01-05T10:00:00Z'),
      ambiguityGuide,
    ]
    for (const text of said) expect(t(text!), text!).not.toMatch(/\b(the|They|full|rates|and)\b/)
  })

  it('anything else, and English, stays as it was written', async () => {
    const { t } = await serverWords('es')
    expect(t('Private felucca at sunset')).toBe('Private felucca at sunset')
    const english = await serverWords('en')
    expect(english.t('A department named "X" already exists')).toBe('A department named "X" already exists')
  })
})
