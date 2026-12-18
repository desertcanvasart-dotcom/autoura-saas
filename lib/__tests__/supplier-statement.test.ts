import { describe, expect, it } from 'vitest'
import { buildStatement, cleanMonth, shiftMonth, statementText } from '@/lib/supplier-statement'
import type { ToPayLine } from '@/lib/supplier-payments'

const line = (o: Partial<ToPayLine>): ToPayLine => ({
  lineId: 'l', bookingId: 'b', bookingNumber: 'BK-1', tripName: 'Nile', service: 'Guide, Giza', serviceDate: '2026-11-03',
  supplierId: 's', supplierName: 'Demo Guide', supplierType: 'guide', currency: 'EGP', total: 2400, estimate: false,
  paid: 0, left: 2400, next: null, state: 'overdue', byHand: false, term: '', ...o,
})

describe('a supplier statement for one month', () => {
  const s = buildStatement('Demo Guide', '2026-11', [
    line({ serviceDate: '2026-11-20', bookingNumber: 'BK-2', service: 'Guide, Old Cairo', total: 2000, left: 0, paid: 2000, state: 'paid' }),
    line({}),
    line({ serviceDate: '2026-11-25', total: 1500, estimate: true, paid: 500, left: 1000 }),
    line({ serviceDate: '2026-11-26', total: null, left: 0, state: 'no_price' }),
    line({ serviceDate: '2026-12-01' }),
  ], [
    { paid_on: '2026-11-21', amount: 2000, currency: 'EGP', method: 'instapay', reference: 'IP-1' },
    { paid_on: '2026-11-28', amount: '500', currency: 'EGP', method: 'cash', reference: null },
    { paid_on: '2026-12-02', amount: 100, currency: 'EGP', method: 'cash', reference: null },
  ])
  it('lists the month’s services in date order, with totals per currency and the month’s payments', () => {
    expect(s.monthLabel).toBe('November 2026')
    expect(s.lines.map(l => l.date)).toEqual(['2026-11-03', '2026-11-20', '2026-11-25', '2026-11-26'])
    expect(s.totals).toEqual([{ currency: 'EGP', total: 5900, paid: 2500, left: 3400 }])
    expect(s.noPrice).toBe(1)
    expect(s.payments).toEqual([
      { date: '2026-11-21', amount: 2000, currency: 'EGP', how: 'InstaPay', reference: 'IP-1' },
      { date: '2026-11-28', amount: 500, currency: 'EGP', how: 'Cash', reference: null },
    ])
  })
  it('reads well on WhatsApp', () => {
    expect(statementText(s, 'Demo Tours')).toBe([
      '*Demo Guide: November 2026*',
      '• 3 Nov BK-1: Guide, Giza, EGP 2,400',
      '• 20 Nov BK-2: Guide, Old Cairo, EGP 2,000, paid',
      '• 25 Nov BK-1: Guide, Giza, EGP 1,500 (estimate), EGP 500 paid',
      '• 26 Nov BK-1: Guide, Giza, price to confirm',
      '',
      '*Total*',
      'EGP 5,900, paid EGP 2,500, left EGP 3,400',
      '',
      '*Paid this month*',
      '• 21 Nov: EGP 2,000 (InstaPay IP-1)',
      '• 28 Nov: EGP 500 (Cash)',
      '',
      'Demo Tours',
    ].join('\n'))
    expect(statementText(buildStatement('X', '2026-10', [], []), null)).toBe('*X: October 2026*\nNo services this month.')
  })
  it('months', () => {
    expect(cleanMonth('2026-11')).toBe('2026-11')
    expect(cleanMonth('2026-13')).toBeNull()
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  })
})
