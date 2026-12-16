import { describe, it, expect } from 'vitest'
import { canDiscount, discountAmount, previewDiscount } from '@/lib/invoices/discount'

const inv = { invoice_type: 'standard', status: 'sent', subtotal: 3000, tax_amount: 0, amount_paid: 0, currency: 'EUR' }

describe('a discount on an existing invoice', () => {
  it('takes an amount as it is, and a percentage of the subtotal', () => {
    expect(discountAmount(150, 'amount', inv)).toBe(150)
    expect(discountAmount(5, 'percent', inv)).toBe(150)
    expect(discountAmount(-20, 'amount', inv)).toBe(0)
  })

  it('a percentage is of the subtotal, before tax', () => {
    const taxed = { ...inv, subtotal: 1000, tax_amount: 140 }
    expect(previewDiscount(10, 'percent', taxed)).toEqual({ discount: 100, total: 1040, problem: null })
  })

  it('shows the new total', () => {
    expect(previewDiscount(150, 'amount', inv)).toEqual({ discount: 150, total: 2850, problem: null })
  })

  it('a discount of zero takes it off', () => {
    expect(previewDiscount(0, 'amount', inv)).toEqual({ discount: 0, total: 3000, problem: null })
  })

  it('refuses a total of zero or less', () => {
    expect(previewDiscount(3000, 'amount', inv).problem).toMatch(/above zero/)
    expect(previewDiscount(120, 'percent', inv).problem).toMatch(/at most 100/)
  })

  it('refuses a total below what was paid', () => {
    expect(previewDiscount(500, 'amount', { ...inv, amount_paid: 2800 }).problem).toMatch(/already been paid/)
    expect(previewDiscount(200, 'amount', { ...inv, amount_paid: 2800 }).problem).toBeNull()
  })

  it('only a standard invoice that is not cancelled', () => {
    expect(canDiscount(inv)).toBe(true)
    expect(canDiscount({ ...inv, invoice_type: 'deposit' })).toBe(false)
    expect(canDiscount({ ...inv, invoice_type: 'final' })).toBe(false)
    expect(canDiscount({ ...inv, status: 'cancelled' })).toBe(false)
  })
})
