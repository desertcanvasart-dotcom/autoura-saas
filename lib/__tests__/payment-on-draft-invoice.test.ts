import { describe, it, expect } from 'vitest'
import fs from 'fs'

// A draft invoice takes no payment (the payments route answers 409). Record
// Payment used to be hidden on a draft invoice page, and the trip page's form
// failed with "mark it sent" while the owner could not find the button. Both
// now offer to mark the invoice sent first.

const src = (f: string) => fs.readFileSync(f, 'utf8')

describe('recording a payment on a draft invoice', () => {
  it('the invoice page shows Record Payment on a draft and marks it sent first', () => {
    const s = src('app/invoices/[id]/page.tsx')
    expect(s).not.toContain("invoice.status !== 'cancelled' && invoice.status !== 'draft' && (")
    expect((s.match(/onClick=\{openPayment\}/g) ?? []).length).toBe(2)
    const open = s.slice(s.indexOf('const openPayment'), s.indexOf('const handleMarkAsSent'))
    expect(open).toContain("invoice?.status === 'draft'")
    expect(open).toContain('await handleMarkAsSent()')
  })
  it('the trip page form marks a draft sent before posting the payment', () => {
    const s = src('components/itineraries/InvoicesPayments.tsx')
    const save = s.slice(s.indexOf('const save = async'))
    const sent = save.indexOf("JSON.stringify({ status: 'sent'")
    const pay = save.indexOf('/payments`, {')
    expect(sent).toBeGreaterThan(-1)
    expect(pay).toBeGreaterThan(sent)
  })
})
