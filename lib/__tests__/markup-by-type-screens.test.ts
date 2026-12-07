import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'
import { MARKUP_TYPES, MARKUP_TYPE_LABELS, markupByTypeError, sameMarkupByType, withMarkupType } from '@/lib/pricing/markup'
import { applyLateDefaults, freshConfig, readCompanyDefaults, startingMarkupByType } from '@/app/pricing-grid/lib/starting-config'
import { shownMarkup } from '@/app/pricing-grid/lib/calculator'
import { b2cPriceInputsChanged } from '@/lib/quotes/b2c-quote-price'
import type { GridConfig } from '@/app/pricing-grid/types'

// Markup by type of service, part 3: Settings, what a new quote starts with,
// and a customer quote whose notes alone were edited.

const db = vi.hoisted(() => ({ role: 'admin', current: {} as Record<string, unknown>, update: null as Record<string, unknown> | null }))
vi.mock('@/lib/supabase-server', () => {
  const chain = (): Record<string, unknown> => {
    const q: Record<string, unknown> = {}
    q.select = () => q
    q.eq = () => q
    q.update = (patch: Record<string, unknown>) => { db.update = patch; return q }
    q.maybeSingle = async () => ({ data: db.current, error: null })
    q.single = async () => ({ data: { ...db.current, ...db.update }, error: null })
    return q
  }
  const supabase = { from: chain }
  return {
    requireAuth: async () => ({ error: null, supabase, tenant_id: 't1', role: db.role, user: { id: 'u1' } }),
    createAuthenticatedClient: async () => supabase,
    createAdminClient: () => ({ rpc: async () => ({ error: null }) }),
  }
})
vi.mock('@/lib/api-role-gate', async original => ({ ...(await original<object>()), gateRole: async () => null }))
vi.mock('@/lib/quotes/quote-season', () => ({ quoteSeasonFor: async () => ({ season_name: null, season_percent: 0 }) }))

const { PATCH } = await import('@/app/api/settings/pricing/route')
const { PUT } = await import('@/app/api/quotes/b2c/[id]/route')
const req = (body: unknown) => ({ json: async () => body }) as unknown as NextRequest
beforeEach(() => { db.role = 'admin'; db.current = {}; db.update = null })

describe('the boxes', () => {
  it('have a name for every type', () => {
    expect(Object.keys(MARKUP_TYPE_LABELS).sort()).toEqual([...MARKUP_TYPES].sort())
  })
  it('an emptied box goes back to the general markup; 0 is a markup', () => {
    expect(withMarkupType(null, 'stay', 15)).toEqual({ stay: 15 })
    expect(withMarkupType({ stay: 15 }, 'tickets', 0)).toEqual({ stay: 15, tickets: 0 })
    expect(withMarkupType({ stay: 15 }, 'stay', null)).toBeNull()
  })
  it('compare by value, whatever the order', () => {
    expect(sameMarkupByType({ stay: 15, tickets: 0 }, { tickets: 0, stay: 15 })).toBe(true)
    expect(sameMarkupByType(null, {})).toBe(true)
    expect(sameMarkupByType({ tickets: 0 }, null)).toBe(false)
  })
})

describe('saving them in Settings', () => {
  it('stores the percentages, and null when all are empty', async () => {
    expect((await PATCH(req({ markup_by_type: { stay: 15, tickets: 0 } }))).status).toBe(200)
    expect(db.update).toEqual({ markup_by_type: { stay: 15, tickets: 0 } })
    await PATCH(req({ markup_by_type: {} }))
    expect(db.update).toEqual({ markup_by_type: null })
  })
  it('leaves them alone when something else is saved', async () => {
    await PATCH(req({ default_margin_percent: 30 }))
    expect(db.update).toEqual({ default_margin_percent: 30 })
  })
  it('refuses an unknown type, a percentage out of range and text', async () => {
    for (const bad of [{ hotel: 15 }, { stay: -1 }, { stay: 201 }, { stay: '15' }, { stay: null }, [15], 'x']) {
      expect(markupByTypeError(bad), JSON.stringify(bad)).not.toBeNull()
      expect((await PATCH(req({ markup_by_type: bad }))).status).toBe(400)
    }
    expect(db.update).toBeNull()
  })
  it('is for admins', async () => {
    db.role = 'manager'
    expect((await PATCH(req({ markup_by_type: { stay: 15 } }))).status).toBe(403)
    expect(db.update).toBeNull()
  })
})

describe('a new quote', () => {
  const builtIn = { tier: 'standard', clientType: 'b2c', currency: 'EUR', marginPercent: 25, itineraryId: null } as unknown as GridConfig
  const company = readCompanyDefaults({ default_margin_percent: 30, markup_by_type: { stay: 15 } })
  const plain = readCompanyDefaults({ default_margin_percent: 30, markup_by_type: null })

  it('starts with the company\'s types, and with none where it has set none', () => {
    expect(freshConfig(builtIn, company)).toMatchObject({ marginPercent: 30, markupByType: { stay: 15 } })
    expect(freshConfig(builtIn, plain)).toMatchObject({ marginPercent: 30, markupByType: null })
    expect(freshConfig(builtIn, null).markupByType).toBeNull()
  })
  it('for B2B has none until a partner is picked', () => {
    expect(freshConfig(builtIn, company, { clientType: 'b2b' })).toMatchObject({ marginPercent: 10, markupByType: null })
    expect(startingMarkupByType('b2b', company)).toBeNull()
  })
  it('takes them when they arrive late, unless a markup was typed or the trip is saved', () => {
    expect(applyLateDefaults(builtIn, builtIn, company)).toMatchObject({ marginPercent: 30, markupByType: { stay: 15 } })
    expect(applyLateDefaults({ ...builtIn, marginPercent: 18 }, builtIn, company).markupByType).toBeUndefined()
    expect(applyLateDefaults({ ...builtIn, markupByType: { guide: 5 } }, builtIn, company)).toMatchObject({ marginPercent: 25, markupByType: { guide: 5 } })
    const trip = { ...builtIn, itineraryId: 'i1' }
    expect(applyLateDefaults(trip, builtIn, company)).toBe(trip)
  })
  it('shows its one markup as typed, or the overall one', () => {
    const totals = { costPerPerson: 500, totalCost: 1000, marginAmount: 180, sellingPricePerPerson: 590, sellingPriceTotal: 1180 }
    expect(shownMarkup(totals, { marginPercent: 17.25, markupByType: null })).toBe(17.25)
    expect(shownMarkup(totals, { marginPercent: 30, markupByType: { stay: 15, tickets: 0 } })).toBe(18)
  })
})

describe('editing a customer quote', () => {
  // 18.33% on 1,234.56 is 1,460.85; it was sold at 1,460.90.
  const saved = { total_cost: 1234.56, margin_percent: 18.33, num_travelers: 2, currency: 'EUR', selling_price: 1460.9 }
  const same = { total_cost: 1234.56, margin_percent: 18.33, num_travelers: 2, currency: 'EUR' }
  const put = (body: unknown) => PUT(req(body), { params: Promise.resolve({ id: 'q1' }) })

  it('notes or dates alone leave the price exactly as it is', async () => {
    db.current = saved
    expect((await put({ ...same, client_notes: 'Hello', valid_until: '2027-01-31' })).status).toBe(200)
    expect(db.update).toMatchObject({ client_notes: 'Hello', valid_until: '2027-01-31' })
    for (const k of ['selling_price', 'price_per_person', 'season_premium', 'season_percent']) expect(db.update).not.toHaveProperty(k)
  })
  it('a new markup reprices', async () => {
    db.current = saved
    await put({ ...same, margin_percent: 20 })
    expect(db.update).toMatchObject({ margin_percent: 20, selling_price: 1481.47 })
  })
  it('each of the four counts as a change; the same number as text does not', () => {
    expect(b2cPriceInputsChanged(saved, {})).toBe(false)
    expect(b2cPriceInputsChanged({ ...saved, margin_percent: '18.33' }, same)).toBe(false)
    expect(b2cPriceInputsChanged(saved, { total_cost: 1234.57 })).toBe(true)
    expect(b2cPriceInputsChanged(saved, { num_travelers: 3 })).toBe(true)
    expect(b2cPriceInputsChanged(saved, { currency: 'USD' })).toBe(true)
  })
})
