import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }) }))

import { BookingList, type BookingRow } from '@/components/bookings/BookingListViews'
import { paidPercent, tripDates } from '@/lib/bookings/list-view'

const row: BookingRow = {
  id: 'b1', number: 'BK-1', status: 'pending_deposit', partPaid: true, note: 'EUR 50.00 short of the deposit', who: null, trip: 'Nile trip',
  dates: '14–19 Feb 2027', travellers: 2, total: 'EUR 3,000.00', paid: 'EUR 250.00', paidPercent: 8, kind: 'B2C',
}

describe('the bookings list', () => {
  it('says trip dates once, whatever month or year they cross', () => {
    expect(tripDates('2027-02-14', '2027-02-19')).toBe('14–19 Feb 2027')
    expect(tripDates('2027-02-28', '2027-03-03')).toBe('28 Feb – 3 Mar 2027')
    expect(tripDates('2026-12-28', '2027-01-03')).toBe('28 Dec 2026 – 3 Jan 2027')
    expect(tripDates('2027-02-14', '2027-02-14')).toBe('14 Feb 2027')
    expect(tripDates('2027-02-14', null)).toBe('14 Feb 2027')
    expect(tripDates(null, '2027-02-14')).toBeNull()
  })

  it('the paid bar stays between empty and full, also with no price', () => {
    expect(paidPercent(900, 3000)).toBe(30)
    expect(paidPercent('4000', 3000)).toBe(100)
    expect(paidPercent(-5, 3000)).toBe(0)
    expect(paidPercent(100, 0)).toBe(0)
    expect(paidPercent(null, null)).toBe(0)
  })

  for (const view of ['table', 'cards', 'compact'] as const) {
    it(`${view}: opens the booking and shows a part-paid deposit`, () => {
      const html = renderToStaticMarkup(createElement(BookingList, { rows: [row], view }))
      for (const t of ['href="/bookings/b1"', 'BK-1', 'No client', 'Nile trip', '14–19 Feb 2027', 'EUR 3,000.00', 'Deposit part paid']) expect(html).toContain(t)
      if (view !== 'compact') for (const t of ['EUR 250.00', 'short of the deposit']) expect(html).toContain(t)
    })
  }
})
