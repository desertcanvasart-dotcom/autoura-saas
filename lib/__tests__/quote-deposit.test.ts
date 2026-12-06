import { describe, it, expect } from 'vitest'
import { quoteDeposit } from '@/lib/quotes/quote-page-data'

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
