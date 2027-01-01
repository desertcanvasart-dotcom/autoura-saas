import { describe, expect, it } from 'vitest'
import { translate } from '@/lib/i18n/core'
import { joinLists } from '@/lib/i18n/lists'

// A screen sometimes has no word for a value (a day block of a type it does
// not know) and hands t() nothing. In Spanish that crashed the whole screen.
describe('a label with nothing in it', () => {
  const spanish = joinLists([{ Open: 'Abrir' }], 'es')

  it.each([undefined, null, ''])('is shown as it is (%s)', empty => {
    expect(translate(spanish, empty as unknown as string)).toBe(empty)
    expect(translate({}, empty as unknown as string)).toBe(empty)
  })

  it('still translates the words beside it', () => {
    expect(translate(spanish, 'Open')).toBe('Abrir')
  })
})
