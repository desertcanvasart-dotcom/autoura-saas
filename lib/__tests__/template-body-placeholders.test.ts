import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { replacePlaceholders, templateBodyHtml, unfilledPlaceholders } from '@/lib/template-placeholders'

// The owner's test email (2026-11-30): the "Deposit request" template
// arrived as one paragraph, with {{trip_name}}, {{deposit}}, … still in it.

const DEPOSIT = `
Dear {{client_first_name}},

Wonderful news — we're ready to reserve {{trip_name}} ({{trip_dates}}) for you.

To confirm the booking, a deposit of {{deposit}} is due by {{deposit_due_date}}.

Warm regards,
{{agent_name}}
{{company_name}}
`

describe('templateBodyHtml — a plain-text template keeps its paragraphs', () => {
  it('blank lines become paragraphs, single breaks become <br/>', () => {
    expect(templateBodyHtml(DEPOSIT)).toBe(
      '<p>Dear {{client_first_name}},</p>' +
      '<p>Wonderful news — we&#39;re ready to reserve {{trip_name}} ({{trip_dates}}) for you.</p>' +
      '<p>To confirm the booking, a deposit of {{deposit}} is due by {{deposit_due_date}}.</p>' +
      '<p>Warm regards,<br/>{{agent_name}}<br/>{{company_name}}</p>',
    )
  })

  it('a template that is already HTML is left as it is', () => {
    const html = '<p>Hi {{client_first_name}}</p><p>Bye</p>'
    expect(templateBodyHtml(html)).toBe(html)
  })

  it('text that merely mentions < and & is escaped, not taken for HTML', () => {
    expect(templateBodyHtml('Pickup < 9am & lunch')).toBe('<p>Pickup &lt; 9am &amp; lunch</p>')
  })

  it('filled in afterwards, values are escaped once', () => {
    const out = replacePlaceholders(templateBodyHtml('Dear {{client_first_name}},\n\nSee you'), { client_first_name: 'Ana & Leo' }, { escape: true })
    expect(out).toBe('<p>Dear Ana &amp; Leo,</p><p>See you</p>')
  })
})

describe('unfilledPlaceholders — what would reach the customer as {{…}}', () => {
  it('lists every placeholder left, once, from subject and body', () => {
    const body = replacePlaceholders(templateBodyHtml(DEPOSIT), { client_first_name: 'Denny', agent_name: 'Rabab Saber', company_name: 'Travel2Egypt', deposit_due_date: 'December 7, 2026' })
    expect(unfilledPlaceholders('Securing your trip: deposit for {{trip_name}}', body)).toEqual(['trip_name', 'trip_dates', 'deposit'])
  })

  it('nothing left = nothing listed', () => {
    expect(unfilledPlaceholders('Hello', '<p>All set</p>', null)).toEqual([])
  })
})

describe('both ways of sending a template refuse unfilled placeholders', () => {
  it('the Email tab composer checks before Send and Schedule', () => {
    const src = readFileSync(join(process.cwd(), 'components/inbox/ComposeModal.tsx'), 'utf8')
    expect(src).toContain('unfilledPlaceholders(subject, body)')
    expect(src).toContain('templateBodyHtml(selectedTemplate.content)')
    expect(src).toContain('templateBodyHtml(template.content)')
  })
  it('the template send route checks on the server', () => {
    const src = readFileSync(join(process.cwd(), 'app/api/templates/send/route.ts'), 'utf8')
    expect(src).toContain('unfilledPlaceholders(')
  })
})
