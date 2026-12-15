import { describe, it, expect } from 'vitest'
import {
  tierStars, propertyCategory, namesShown, bookingDepositPaid, settingOn,
  hideNamesInText, customerOvernight, SHOW_NAMES, type PropertyNameRule,
} from '@/lib/customer-page/property-names'
import type { NightProperty } from '@/lib/pricing/night-text'

// Made-up properties (demo data only).
const catalog: NightProperty[] = [
  { id: 'h-garden-std', name: 'Garden Lotus Palace Hotel', kind: 'hotel', tier: 'standard' },
  { id: 'h-garden-dlx', name: 'Garden Lotus Palace Hotel', kind: 'hotel', tier: 'deluxe' },
  { id: 'h-oasis', name: 'Golden Oasis Resort', kind: 'hotel', tier: 'luxury' },
  { id: 'h-cheap', name: 'Little Papyrus Inn', kind: 'hotel', tier: 'budget' },
  { id: 's-queen', name: 'MS SUN QUEEN', kind: 'ship', tier: 'deluxe' },
]

const hide = (over: Partial<PropertyNameRule> = {}): PropertyNameRule => ({
  hide: true, catalog, pricedIds: new Set(), tripTier: null, ...over,
})

describe('wording (owner 2026-12-12: stars from the tier)', () => {
  it('maps each tier to stars', () => {
    expect(tierStars('budget')).toBe('3-star')
    expect(tierStars('Standard')).toBe('4-star')
    expect(tierStars('deluxe')).toBe('5-star')
    expect(tierStars('luxury')).toBe('5-star luxury')
    expect(tierStars('mystery')).toBeNull()
    expect(tierStars(null)).toBeNull()
  })
  it('names the category', () => {
    expect(propertyCategory('hotel', 'standard')).toBe('4-star hotel')
    expect(propertyCategory('cruise', 'deluxe')).toBe('5-star Nile cruise')
    expect(propertyCategory('ship', 'luxury')).toBe('5-star luxury Nile cruise')
    expect(propertyCategory('hotel', null)).toBe('hotel')
    expect(propertyCategory('cruise', undefined)).toBe('Nile cruise')
  })
})

describe('when the names show', () => {
  it('only the company setting hides them; deposit or the sender shows them', () => {
    expect(namesShown({ settingOn: false, showOnThisTrip: false, depositPaid: false })).toBe(true)
    expect(namesShown({ settingOn: true, showOnThisTrip: false, depositPaid: false })).toBe(false)
    expect(namesShown({ settingOn: true, showOnThisTrip: true, depositPaid: false })).toBe(true)
    expect(namesShown({ settingOn: true, showOnThisTrip: false, depositPaid: true })).toBe(true)
  })
  it('a booking counts as paid with money recorded or a paid status, never when cancelled', () => {
    expect(bookingDepositPaid({ status: 'pending_deposit', total_paid: 0 })).toBe(false)
    expect(bookingDepositPaid({ status: 'pending_deposit', total_paid: '150.00' })).toBe(true)
    expect(bookingDepositPaid({ status: 'confirmed', total_paid: 0 })).toBe(true)
    expect(bookingDepositPaid({ status: 'paid_full', total_paid: null })).toBe(true)
    expect(bookingDepositPaid({ status: 'cancelled', total_paid: 500 })).toBe(false)
  })
  it('reads the setting only when it is exactly true', () => {
    expect(settingOn({ hotelNamesAfterDeposit: true })).toBe(true)
    expect(settingOn({ hotelNamesAfterDeposit: 'yes' })).toBe(false)
    expect(settingOn({})).toBe(false)
    expect(settingOn(null)).toBe(false)
  })
})

describe('hideNamesInText', () => {
  it('leaves text alone when names are shown', () => {
    const t = 'Transfer to Garden Lotus Palace Hotel.'
    expect(hideNamesInText(t, SHOW_NAMES)).toBe(t)
  })
  it('writes the category in place of each hotel and ship', () => {
    const out = hideNamesInText('Transfer to the Garden Lotus Palace Hotel and check in. Tomorrow embark MS Sun Queen.', hide())
    expect(out).toBe('Transfer to your 4-star hotel and check in. Tomorrow embark your 5-star Nile cruise.')
    expect(out).not.toMatch(/Lotus|Queen/)
  })
  it('capitalises at the start of a sentence', () => {
    expect(hideNamesInText('Golden Oasis Resort welcomes you.', hide())).toBe('Your 5-star luxury hotel welcomes you.')
    expect(hideNamesInText('Arrive. The Little Papyrus Inn is close.', hide())).toBe('Arrive. Your 3-star hotel is close.')
  })
  it("uses the tier of the row this trip is priced at", () => {
    const out = hideNamesInText('Overnight at Garden Lotus Palace.', hide({ pricedIds: new Set(['h-garden-dlx']) }))
    expect(out).toBe('Overnight at your 5-star hotel.')
  })
  it('handles null and text with no names', () => {
    expect(hideNamesInText(null, hide())).toBeNull()
    expect(hideNamesInText('Visit Karnak Temple.', hide())).toBe('Visit Karnak Temple.')
  })
})

describe('customerOvernight', () => {
  const gridHotel = { service_type: 'accommodation', service_name: 'Golden Oasis Resort Luxor (luxury | BB)', description: '[pricing-grid:accommodation] x', rate_table: 'accommodation_rates', rate_id: 'h-oasis' }
  const gridShip = { service_type: 'accommodation', service_name: 'MS SUN QUEEN (3N, standard)', description: '[pricing-grid:cruise] x', rate_table: 'nile_cruises', rate_id: 's-queen' }
  it('shows the name when names are shown', () => {
    expect(customerOvernight([gridHotel], SHOW_NAMES)).toEqual({ name: 'Golden Oasis Resort Luxor', kind: 'hotel' })
  })
  it('shows the category from the pinned rate when hidden', () => {
    expect(customerOvernight([gridHotel], hide())).toEqual({ name: '5-star luxury hotel', kind: 'hotel' })
    expect(customerOvernight([gridShip], hide())).toEqual({ name: '5-star Nile cruise', kind: 'cruise' })
  })
  it('finds the tier by name when the line is not pinned, else the trip tier, else no stars', () => {
    const engine = { service_type: 'hotel', service_name: 'Hotel - Little Papyrus Inn (Aswan)' }
    expect(customerOvernight([engine], hide())?.name).toBe('3-star hotel')
    const unknown = { service_type: 'hotel', service_name: 'Hotel - Somewhere Else Lodge (Aswan)' }
    expect(customerOvernight([unknown], hide({ tripTier: 'standard' }))?.name).toBe('4-star hotel')
    expect(customerOvernight([unknown], hide())?.name).toBe('Hotel')
  })
  it('never returns the name when hidden', () => {
    for (const line of [gridHotel, gridShip, { service_type: 'hotel', supplier_name: 'Garden Lotus Palace Hotel', service_name: 'x (2 persons)' }]) {
      const got = customerOvernight([line], hide())
      expect(got?.name).not.toMatch(/Lotus|Oasis|Queen/i)
    }
  })
})
