import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { resolveCustomerLook, storedLookSchema } from '@/lib/customer-page/look'

// Stage E (docs/plans/TRIP-PAGE.md): after the trip the page says thank you
// and offers the company's OWN review page, set in Settings → Customer pages.

const ROOT = path.join(__dirname, '..', '..')
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8')

describe('the review link', () => {
  it('is stored per company, https only', () => {
    expect(storedLookSchema.safeParse({ reviewUrl: 'https://g.page/r/abc/review' }).success).toBe(true)
    expect(storedLookSchema.safeParse({ reviewUrl: 'http://example.com' }).success).toBe(false)
    expect(storedLookSchema.safeParse({ reviewUrl: 'javascript:alert(1)' }).success).toBe(false)
  })

  it('resolves from the company\'s own settings, and is none when unset or invalid', () => {
    const look = (customer_page: unknown) => resolveCustomerLook({ tenant: { company_name: 'X', customer_page } })
    expect(look({ reviewUrl: 'https://www.tripadvisor.com/x' }).reviewUrl).toBe('https://www.tripadvisor.com/x')
    expect(look({}).reviewUrl).toBeNull()
    expect(look({ reviewUrl: 'ftp://nope' }).reviewUrl).toBeNull()
  })
})

describe('the trip page after the trip', () => {
  const page = read('app/q/[token]/page.tsx')
  it('thanks the traveller once the trip is over, booked trips only', () => {
    expect(page).toContain("{phase === 'after' && booked && (")
    expect(page).toContain('Thank you for travelling with us')
  })
  it('offers the review page only when the company has one, in a new tab', () => {
    expect(page).toContain('{look.reviewUrl && (')
    expect(page).toMatch(/href=\{look\.reviewUrl\} target="_blank" rel="noopener noreferrer"/)
  })
})

describe('the WhatsApp thank-you', () => {
  const route = read('app/api/whatsapp/send-thankyou/route.ts')
  it('sends the company\'s own review link when set, never a shared one', () => {
    expect(route).toContain('loadCustomerLook(')
    expect(route).toContain('.then(l => l.reviewUrl)')
    expect(route).not.toContain('REVIEW_URL')
  })
})
