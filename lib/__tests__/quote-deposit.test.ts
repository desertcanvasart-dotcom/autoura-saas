import { describe, it, expect } from 'vitest'
import { quoteDeposit } from '@/lib/quotes/quote-page-data'
import { resolveDepositRule } from '@/lib/bookings/deposit-rule'

describe('the deposit line on the quote page', () => {
  it('shows the company deposit and its amount on the total', () => {
    expect(quoteDeposit({ deposit_percent: 10 }, 3209.92)).toEqual({ percent: 10, amount: 320.99 })
  })
  it('shows nothing when the company never set a deposit (no 30% default on a client page)', () => {
    expect(quoteDeposit({ deposit_percent: null }, 1000)).toBeNull()
    expect(quoteDeposit(null, 1000)).toBeNull()
  })
  it('shows nothing for 0% or 100%, and no amount without a total', () => {
    expect(quoteDeposit({ deposit_percent: 0 }, 1000)).toBeNull()
    expect(quoteDeposit({ deposit_percent: 100 }, 1000)).toBeNull()
    expect(quoteDeposit({ deposit_percent: '10' }, null)).toEqual({ percent: 10, amount: null })
  })
})

describe('a day tour has its own deposit; a package is agreed case by case (T2E, 12-06)', () => {
  const t2e = { deposit_percent: null, day_tour_deposit_percent: 10 }
  it('a day tour quote: 10%', () => {
    expect(quoteDeposit(t2e, 294.45, true)).toEqual({ percent: 10, amount: 29.45 })
  })
  it('a package quote: a deposit as agreed, no figure', () => {
    expect(quoteDeposit(t2e, 3209.92, false)).toEqual({ percent: null, amount: null })
  })
  it('a company deposit still covers packages, and day tours when no day-tour % is set', () => {
    expect(quoteDeposit({ deposit_percent: 25, day_tour_deposit_percent: 10 }, 1000, false)).toEqual({ percent: 25, amount: 250 })
    expect(quoteDeposit({ deposit_percent: 25 }, 1000, true)).toEqual({ percent: 25, amount: 250 })
  })
  it('the booking of a day tour takes 10%; a package keeps the company deposit or the default', () => {
    expect(resolveDepositRule({ tenant: t2e, dayTour: true }).depositPercent).toBe(10)
    expect(resolveDepositRule({ tenant: t2e, dayTour: false }).depositPercent).toBe(30)
    expect(resolveDepositRule({ tenant: t2e, dayTour: true, explicitPercent: 20 }).depositPercent).toBe(20)
  })
})
