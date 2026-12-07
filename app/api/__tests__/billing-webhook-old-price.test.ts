import { describe, it, expect, vi, beforeEach } from 'vitest'

// After a price change subscription_plans holds only the new Stripe prices.
// A company still paying the old one must keep syncing to its plan.

const h = vi.hoisted(() => ({ price: {} as { id: string; metadata: Record<string, string> }, saved: [] as Array<{ plan_id: string }> }))

const subscription = () => ({
  id: 'sub_1', customer: 'cus_1', status: 'active', metadata: { tenant_id: 't1' },
  items: { data: [{ current_period_start: 1796000000, current_period_end: 1798600000, price: { ...h.price, recurring: { interval: 'month' } } }] },
})

vi.mock('next/headers', () => ({ headers: async () => new Map([['stripe-signature', 'sig']]) }))
vi.mock('@/lib/stripe', () => ({
  verifyWebhookSignature: () => ({ id: 'evt_1', type: 'customer.subscription.updated', data: { object: subscription() } }),
  stripe: { subscriptions: { retrieve: async () => subscription() } },
}))
vi.mock('@/lib/monitoring/error-alerts', () => ({ reportServerError: async () => {} }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => {
      let filter = ''
      const result = () => {
        if (table !== 'subscription_plans') return { data: null, error: null }
        const found = filter.includes('price_new') || filter === 'slug=solo'
        return { data: found ? { id: 'plan_solo' } : null, error: null }
      }
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'insert', 'update', 'delete']) q[m] = () => q
      q.or = (f: string) => { filter = f; return q }
      q.eq = (c: string, v: string) => { filter = `${c}=${v}`; return q }
      q.upsert = (row: { plan_id: string }) => { if (table === 'tenant_subscriptions') h.saved.push(row); return q }
      q.single = q.maybeSingle = async () => result()
      q.then = (ok: (r: unknown) => void) => ok({ data: null, error: null })
      return q
    },
    rpc: async () => ({ data: null, error: null }),
  }),
}))

import { POST } from '@/app/api/billing/webhook/route'

const call = () => POST(new Request('http://x/api/billing/webhook', { method: 'POST', body: '{}' }) as never)

beforeEach(() => {
  h.saved = []
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec'
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('a subscription update', () => {
  it('finds the plan by today’s price', async () => {
    h.price = { id: 'price_new', metadata: {} }
    expect((await call()).status).toBe(200)
    expect(h.saved[0]?.plan_id).toBe('plan_solo')
  })

  it('finds the plan of an archived price by the name on the price', async () => {
    h.price = { id: 'price_old', metadata: { autoura_plan_slug: 'solo' } }
    expect((await call()).status).toBe(200)
    expect(h.saved[0]?.plan_id).toBe('plan_solo')
  })

  it('still fails loudly for a price nobody knows', async () => {
    h.price = { id: 'price_other', metadata: {} }
    expect((await call()).status).toBe(500)
    expect(h.saved).toEqual([])
  })
})
