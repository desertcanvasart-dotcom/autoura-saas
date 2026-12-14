import { describe, it, expect } from 'vitest'
import { templateMatches } from '@/lib/template-search'
import { replacePlaceholders, safeUrl, getPlaceholders, PLACEHOLDER_REFERENCE } from '@/lib/template-placeholders'

const pay = { name: 'Sawa — Payment link (ES)', subject: 'Su enlace de pago seguro: {{trip_name}}', content: '<p>Estimado/a {{client_first_name}}: <b>depósito</b></p>' }

describe('template search', () => {
  it('an empty search shows everything', () => {
    expect(templateMatches(pay, '  ')).toBe(true)
  })
  it('every word must match, in name, subject or wording, ignoring case and accents', () => {
    expect(templateMatches(pay, 'payment')).toBe(true)
    expect(templateMatches(pay, 'PAGO enlace')).toBe(true)
    expect(templateMatches(pay, 'deposito')).toBe(true)
    expect(templateMatches(pay, 'payment cancel')).toBe(false)
  })
  it('does not match the markup itself', () => {
    expect(templateMatches(pay, '<b>')).toBe(false)
  })
})

describe('payment link placeholder', () => {
  it('is documented, so the Fill Template dialog and editor know it', () => {
    expect(PLACEHOLDER_REFERENCE.some(p => p.key === 'payment_link')).toBe(true)
    expect(getPlaceholders('Pay here: {{payment_link}}')).toEqual(['payment_link'])
  })
  it('a web address becomes a link in an HTML body, escaped', () => {
    expect(replacePlaceholders('<p>{{payment_link}}</p>', { payment_link: ' https://pay.example.com/x?a=1&b=2 ' }, { escape: true }))
      .toBe('<p><a href="https://pay.example.com/x?a=1&amp;b=2">https://pay.example.com/x?a=1&amp;b=2</a></p>')
  })
  it('anything that is not one http(s) address stays escaped text', () => {
    expect(replacePlaceholders('{{x}}', { x: 'javascript:alert(1)' }, { escape: true })).toBe('javascript:alert(1)')
    expect(replacePlaceholders('{{x}}', { x: 'see https://a.example.com now' }, { escape: true })).toBe('see https://a.example.com now')
    expect(replacePlaceholders('{{x}}', { x: '<b>Smith</b>' }, { escape: true })).toBe('&lt;b&gt;Smith&lt;/b&gt;')
    expect(safeUrl('https://"onmouseover=x')).toBeNull()
  })
  it('the subject (no escape) keeps the plain address', () => {
    expect(replacePlaceholders('Pay: {{payment_link}}', { payment_link: 'https://pay.example.com/x' })).toBe('Pay: https://pay.example.com/x')
  })
})
