import { describe, expect, it } from 'vitest'
import { buildSupplierPayItems, type DuePayLine } from '@/lib/dashboard/attention'
import { supplierPayBell } from '@/lib/supplier-payments-morning'

const due = (o: Partial<DuePayLine> & { on: string; amount?: number }): DuePayLine => ({
  bookingId: 'b1', bookingNumber: 'BK-1', tripName: 'Nile', supplierName: 'Demo Hotel', currency: 'EGP',
  state: 'week', ...o, next: { on: o.on, amount: o.amount ?? 1000 },
})

describe('Needs attention: supplier payments', () => {
  const today = '2026-12-16' // a Wednesday
  it('one row per booking, overdue or due within 3 days; overdue is urgent', () => {
    const items = buildSupplierPayItems([
      due({ on: '2026-12-18', supplierName: 'Demo Guide', amount: 2400 }),
      due({ on: '2026-12-10', amount: 540 }),
      due({ on: '2026-12-25' }),
      due({ bookingId: 'b2', bookingNumber: 'BK-2', on: '2026-12-19' }),
      due({ bookingId: 'b3', on: '2026-12-01', state: 'paid' }),
      due({ bookingId: 'b4', on: '2026-12-01', state: 'no_price' }),
    ], today)
    expect(items.map(i => [i.bookingId, i.severity, i.detail])).toEqual([
      ['b1', 'urgent', { count: 2, overdue: 1, name: 'Demo Hotel', currency: 'EGP', amount: 540, due: '2026-12-10' }],
      ['b2', 'soon', { count: 1, overdue: 0, name: 'Demo Hotel', currency: 'EGP', amount: 1000, due: '2026-12-19' }],
    ])
    expect(items[0].href).toBe('/bookings/b1?tab=suppliers')
  })
})

describe('the morning bell for supplier payments', () => {
  const lines = [
    due({ on: '2026-12-13', amount: 540 }),
    due({ on: '2026-12-16', supplierName: 'Demo Guide', bookingNumber: null }),
    due({ on: '2026-12-20', supplierName: 'Demo Transport', currency: 'USD', amount: 300 }),
    due({ on: '2026-12-30' }),
  ]
  it('on Monday: what is due this week and what is overdue', () => {
    expect(supplierPayBell(lines, '2026-12-14')).toEqual({
      title: 'Supplier payments: 2 due this week, 1 overdue',
      message: 'Demo Hotel, EGP 540, overdue since 13 Dec (BK-1)\nDemo Guide, EGP 1,000, due 16 Dec\nDemo Transport, USD 300, due 20 Dec (BK-1)',
      link: '/supplier-bills?tab=to-pay',
    })
  })
  it('other days: only what became overdue that day, else nothing', () => {
    expect(supplierPayBell(lines, '2026-12-17')).toMatchObject({ title: 'Supplier payments: 1 became overdue', message: 'Demo Guide, EGP 1,000, overdue since 16 Dec' })
    expect(supplierPayBell(lines, '2026-12-18')).toBeNull()
    expect(supplierPayBell([], '2026-12-14')).toBeNull()
  })
})
