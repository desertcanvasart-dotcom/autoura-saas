import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { balanceRule, cleanPayLink, depositPayLink, restAfterDeposit, showPayBox } from '@/lib/quotes/deposit-pay'
import { PAGE_WORDS, PAGE_WORDS_EN } from '@/lib/customer-language/page-words'
import { MESSAGE_WORDS, MESSAGE_WORDS_EN } from '@/lib/customer-language/message-words'

const src = (p: string) => readFileSync(join(process.cwd(), p), 'utf8')

describe('deposit after Accept (migration 548)', () => {
  it('reads when the rest is paid', () => {
    expect(balanceRule({ balance_due: 'on_arrival' })).toEqual({ due: 'on_arrival', daysBefore: null })
    expect(balanceRule({ balance_due: 'before_trip', balance_days_before: 30 })).toEqual({ due: 'before_trip', daysBefore: 30 })
    // Before the trip with no days: the old "as agreed" wording.
    expect(balanceRule({ balance_due: 'before_trip', balance_days_before: null })).toEqual({ due: null, daysBefore: null })
    expect(balanceRule({ balance_due: 'whenever' })).toEqual({ due: null, daysBefore: null })
    expect(balanceRule(null)).toEqual({ due: null, daysBefore: null })
  })

  it('keeps only http(s) payment links', () => {
    expect(cleanPayLink(' https://pay.example.com/abc ')).toBe('https://pay.example.com/abc')
    expect(cleanPayLink('javascript:alert(1)')).toBeNull()
    expect(cleanPayLink('pay.example.com')).toBeNull()
    expect(cleanPayLink('')).toBeNull()
    expect(cleanPayLink(42)).toBeNull()
    expect(cleanPayLink(`https://x.com/${'a'.repeat(1000)}`)).toBeNull()
  })

  it("uses the quote's own link before the company's", () => {
    expect(depositPayLink('https://a.example/1', 'https://b.example/2')).toBe('https://a.example/1')
    expect(depositPayLink(null, 'https://b.example/2')).toBe('https://b.example/2')
    expect(depositPayLink('not a link', null)).toBeNull()
  })

  it('works out the rest after the deposit', () => {
    expect(restAfterDeposit(1200, 120)).toBe(1080)
    expect(restAfterDeposit(999.99, 100)).toBe(899.99)
    expect(restAfterDeposit(null, 120)).toBeNull()
    expect(restAfterDeposit(1200, null)).toBeNull()
  })

  it('shows the pay box after Accept, and on a booking until the deposit is paid', () => {
    expect(showPayBox({ accepted: true })).toBe(true)
    expect(showPayBox({ accepted: false })).toBe(false)
    expect(showPayBox({ accepted: true, booking: { total_paid: 0, deposit_amount: 120 } })).toBe(true)
    expect(showPayBox({ accepted: true, booking: { total_paid: 120, deposit_amount: 120 } })).toBe(false)
    expect(showPayBox({ accepted: true, booking: { total_paid: 0, deposit_amount: null } })).toBe(true)
    expect(showPayBox({ accepted: true, booking: { total_paid: 50, deposit_amount: null } })).toBe(false)
  })

  it('has the page words in every language, with the same blanks', () => {
    const keys = ['depositShort', 'restArrival', 'restBefore', 'payTitle', 'payText', 'payTextPlain', 'payButton', 'payComing', 'payPaidNote'] as const
    const blanks = (t: string) => (t.match(/\{\w+\}/g) ?? []).sort().join(',')
    for (const [lang, w] of Object.entries(PAGE_WORDS)) {
      for (const k of keys) {
        expect(w[k], `${lang}.${k}`).toBeTruthy()
        expect(blanks(w[k]), `${lang}.${k}`).toBe(blanks(PAGE_WORDS_EN[k]))
      }
    }
  })

  it('has the "accept to confirm" message words in every language, with the same blanks', () => {
    const keys = ['confirmSubject', 'confirmThanks', 'confirmPay', 'confirmPayPlain', 'confirmRestArrival', 'confirmRestBefore'] as const
    const blanks = (t: string) => (t.match(/\{\w+\}/g) ?? []).sort().join(',')
    for (const [lang, w] of Object.entries(MESSAGE_WORDS)) {
      for (const k of keys) {
        expect(w[k], `${lang}.${k}`).toBeTruthy()
        expect(blanks(w[k]), `${lang}.${k}`).toBe(blanks(MESSAGE_WORDS_EN[k]))
      }
    }
  })

  it('the migration adds the columns with their checks', () => {
    const sql = src('supabase/migrations/548_deposit_after_accept.sql')
    expect(sql).toMatch(/balance_due[\s\S]*on_arrival[\s\S]*before_trip/)
    expect(sql).toMatch(/balance_days_before/)
    expect(sql.match(/deposit_pay_link/g)?.length).toBeGreaterThanOrEqual(2)
  })

  it('the quote page opens the link in a new tab without the page address', () => {
    const box = src('app/q/[token]/PayDeposit.tsx')
    expect(box).toMatch(/target="_blank" rel="noopener noreferrer"/)
    const page = src('app/q/[token]/page.tsx')
    expect(page).toMatch(/state === 'accepted' && \(confirming[\s\S]{0,400}<PayDeposit/)
  })

  it('a "they said yes" send keeps the link they have, page only, one price', () => {
    const send = src('lib/quotes/send-quote.ts')
    expect(send).toMatch(/purpose === 'confirm' \? \{ \.\.\.input, parts: 'page', withVersions: \[\], keepLink: true \}/)
  })

  it('the Accept bell asks for the link when there is none', () => {
    expect(src('lib/quotes/quote-page-actions.ts')).toMatch(/Add their deposit payment link/)
  })

  it('saving a quote link is for staff, scoped to the company', () => {
    const route = src('app/api/quotes/[type]/[id]/deposit-link/route.ts')
    expect(route).toMatch(/gateRole\('staff'\)/)
    expect(route).toMatch(/\.eq\('tenant_id', tenant_id\)/)
    expect(route).toMatch(/cleanPayLink/)
  })
})
