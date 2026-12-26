import { describe, it, expect } from 'vitest'
import { validateDepartureSync, mapSyncStatus, durationDays, findLinkedTemplate, upsertMirroredDeparture } from '@/lib/departure-mirror'

const VALID = {
  brand: 'sawa-tours',
  event: 'departure.sync',
  departure: {
    externalId: 1037, route: 'Giza Pyramids day tour', type: 'day_tour',
    date: '2026-10-07', endDate: null, time: '09:00', city: 'Cairo',
    minSeats: 4, maxSeats: 12, seatsTaken: 3, status: 'open', priceFrom: 52, currency: 'USD',
  },
}

describe('validateDepartureSync', () => {
  it('accepts a valid snapshot (numeric externalId included)', () => {
    expect(validateDepartureSync(VALID).ok).toBe(true)
  })
  it('requires brand, externalId, route, date and a known status', () => {
    for (const strip of [
      (p: any) => delete p.brand,
      (p: any) => delete p.departure.externalId,
      (p: any) => delete p.departure.route,
      (p: any) => (p.departure.date = '07/10/2026'),
      (p: any) => (p.departure.status = 'exploded'),
    ]) {
      const p = JSON.parse(JSON.stringify(VALID))
      strip(p)
      expect(validateDepartureSync(p).ok).toBe(false)
    }
  })
  it('rejects a malformed endDate but accepts null', () => {
    const p = JSON.parse(JSON.stringify(VALID))
    p.departure.endDate = 'soon'
    expect(validateDepartureSync(p).ok).toBe(false)
    p.departure.endDate = null
    expect(validateDepartureSync(p).ok).toBe(true)
  })
})

describe('mapSyncStatus', () => {
  it('maps the Sawa lifecycle onto tour_departures statuses', () => {
    expect(mapSyncStatus('open')).toEqual({ status: 'open', isGuaranteed: false })
    expect(mapSyncStatus('minimum_reached')).toEqual({ status: 'guaranteed', isGuaranteed: true })
    expect(mapSyncStatus('supplier_confirmed')).toEqual({ status: 'guaranteed', isGuaranteed: true })
    expect(mapSyncStatus('closed')).toEqual({ status: 'full', isGuaranteed: false })
    expect(mapSyncStatus('cancelled')).toEqual({ status: 'cancelled', isGuaranteed: false })
  })
  it('refuses to mirror pending_review (Sawa-internal state)', () => {
    expect(mapSyncStatus('pending_review')).toBeNull()
  })
})

describe('durationDays', () => {
  it('day tour = 1; package = inclusive span; garbage falls back to 1', () => {
    expect(durationDays('2026-10-07', null)).toBe(1)
    expect(durationDays('2026-10-07', '2026-10-11')).toBe(5)
    expect(durationDays('2026-10-07', '2026-10-01')).toBe(1)
  })
})

// A stand-in for the Supabase client: records what was written, and answers
// the tour lookup and the existing-departure lookup from the given values.
type Client = Parameters<typeof upsertMirroredDeparture>[0]
type Row = Record<string, unknown>

function fakeSupabase(opts: { template?: string | null; templateError?: boolean; existing?: string | null }) {
  const writes: Array<{ op: string; row: Row }> = []
  const from = (table: string) => {
    const q = {
      select: () => q,
      eq: () => q,
      maybeSingle: async () => {
        if (table === 'tour_templates') {
          if (opts.templateError) return { data: null, error: { message: 'column external_source does not exist' } }
          return { data: opts.template ? { id: opts.template } : null, error: null }
        }
        return { data: opts.existing ? { id: opts.existing } : null, error: null }
      },
      update: (row: Row) => { writes.push({ op: 'update', row }); const done = { eq: () => done, then: (ok: (v: { error: null }) => unknown) => Promise.resolve({ error: null }).then(ok) }; return done },
      insert: (row: Row) => {
        writes.push({ op: 'insert', row })
        return { select: () => ({ single: async () => ({ data: { id: 'new-dep' }, error: null }) }) }
      },
    }
    return q
  }
  return { client: { from } as unknown as Client, writes }
}

describe('tour link (tourProductId)', () => {
  const withProduct = () => {
    const p = JSON.parse(JSON.stringify(VALID))
    p.departure.tourProductId = 'tour_memphis_saqqara_dahshur_birth_of_mq41k505'
    return p
  }

  it('accepts a product id and rejects an empty or non-string one', () => {
    expect(validateDepartureSync(withProduct()).ok).toBe(true)
    for (const bad of ['', '  ', 42]) {
      const p = withProduct()
      p.departure.tourProductId = bad
      expect(validateDepartureSync(p).ok).toBe(false)
    }
    const p = withProduct()
    p.departure.tourProductId = null
    expect(validateDepartureSync(p).ok).toBe(true)
  })

  it('sets template_id when a tour carries the product id', async () => {
    const { client, writes } = fakeSupabase({ template: 'tpl-1' })
    await upsertMirroredDeparture(client, 'tenant-1', withProduct())
    expect(writes[0].op).toBe('insert')
    expect(writes[0].row.template_id).toBe('tpl-1')
  })

  it('leaves template_id alone when no tour matches, so a hand-set tour survives', async () => {
    const { client, writes } = fakeSupabase({ template: null, existing: 'dep-1' })
    await upsertMirroredDeparture(client, 'tenant-1', withProduct())
    expect(writes[0].op).toBe('update')
    expect('template_id' in writes[0].row).toBe(false)
  })

  it('still stores the departure when the lookup fails', async () => {
    const { client, writes } = fakeSupabase({ templateError: true })
    const res = await upsertMirroredDeparture(client, 'tenant-1', withProduct())
    expect(res.outcome).toBe('created')
    expect('template_id' in writes[0].row).toBe(false)
  })

  it('does not look anything up without a product id', async () => {
    const { client } = fakeSupabase({ template: 'tpl-1' })
    expect(await findLinkedTemplate(client, 'tenant-1', undefined)).toBeNull()
  })
})
