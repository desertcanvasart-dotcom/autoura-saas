import { describe, expect, it } from 'vitest'
import { bucketCounts, dueHint, inBucket, oldOwed, sumMoney } from '@/lib/supplier-payments-view'
import type { ToPayLine, ToPaySupplier } from '@/lib/supplier-payments'

const line = (o: Partial<ToPayLine>): ToPayLine => ({
  lineId: Math.random().toString(36), bookingId: 'b', bookingNumber: 'BK-1', tripName: null, service: 'Hotel night', serviceDate: '2026-12-01',
  supplierId: 's', supplierName: 'Demo Hotel', supplierType: 'hotel', currency: 'EGP', total: 100, estimate: false, paid: 0, left: 100,
  next: { on: '2026-12-10', amount: 100, kind: 'full' } as ToPayLine['next'], state: 'overdue', byHand: false, term: '', ...o,
})
const supplier = (lines: ToPayLine[]): ToPaySupplier => ({ key: 's', name: 'Demo Hotel', supplierId: 's', type: 'hotel', chosen: true, lines, left: sumMoney(lines), state: lines[0].state, next: null })

describe('to pay view helpers', () => {
  it('sums each currency, largest first', () => {
    expect(sumMoney([line({ left: 50, currency: 'USD' }), line({ left: 300 }), line({ left: 200 })])).toEqual([{ currency: 'EGP', amount: 500 }, { currency: 'USD', amount: 50 }])
  })

  it('a box keeps only its own lines and totals', () => {
    const s = supplier([line({ left: 100 }), line({ left: 40, state: 'later', next: { on: '2027-03-01', amount: 40, kind: 'full' } as ToPayLine['next'] })])
    const late = inBucket(s, 'overdue')!
    expect(late.lines).toHaveLength(1)
    expect(late.left).toEqual([{ currency: 'EGP', amount: 100 }])
    expect(inBucket(s, 'later')!.next).toBe('2027-03-01')
    expect(inBucket(s, 'week')).toBeNull()
    expect(inBucket(s, null)).toBe(s)
  })

  it('counts suppliers per box', () => {
    const a = supplier([line({}), line({ state: 'week' })])
    const b = supplier([line({ state: 'later' })])
    expect(bucketCounts([a, b])).toEqual({ overdue: 1, week: 1, month: 0, later: 1 })
  })

  it('says how late or soon', () => {
    const t = '2026-12-19'
    expect(dueHint('2026-12-19', t)).toBe('today')
    expect(dueHint('2026-12-20', t)).toBe('tomorrow')
    expect(dueHint('2026-12-18', t)).toBe('1 day late')
    expect(dueHint('2026-12-24', t)).toBe('in 5 days')
    expect(dueHint('2027-01-09', t)).toBe('in 3 weeks')
    expect(dueHint('2025-01-12', t)).toBe('23 months late')
    expect(dueHint('2026-01-05', t)).toBe('11 months late')
  })

  it('counts lines for services more than 2 months ago', () => {
    const s = supplier([line({ serviceDate: '2025-01-01' }), line({ serviceDate: '2026-12-01' }), line({ serviceDate: '2025-02-01', left: 0, state: 'paid' })])
    expect(oldOwed([s], '2026-12-19')).toBe(1)
  })
})
