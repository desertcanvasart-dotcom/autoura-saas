// Owner, 2026-12-30: 30 days after the trip ends, typed passport numbers and
// expiry dates go; the traveller's name stays. Invented people and numbers.
import { describe, it, expect } from 'vitest'
import { clearOldPassportDetails, passportCutoff } from '@/lib/portal/passport-details'

type Row = { id: string; first_name: string; passport_number: string | null; passport_expiry: string | null; end: string | null }
function fake(rows: Row[], fail: { read?: boolean; write?: boolean } = {}) {
  return { from: () => {
    let cut = '', limit = 1e9, set: Partial<Row> | null = null, ids: string[] = []
    const q = {
      select: () => q, order: () => q,
      or: (f: string) => { expect(f).toBe('passport_number.not.is.null,passport_expiry.not.is.null'); return q },
      lt: (c: string, v: string) => { expect(c).toBe('bookings.end_date'); cut = v; return q },
      limit: (n: number) => { limit = n; return q },
      update: (v: Partial<Row>) => { set = v; return q },
      in: (_: string, v: string[]) => { ids = v; return q },
      then: (ok: (v: unknown) => void) => {
        if (set) { if (fail.write) return ok({ error: { message: 'write failed' } }); rows.filter(r => ids.includes(r.id)).forEach(r => Object.assign(r, set)); return ok({ error: null }) }
        if (fail.read) return ok({ data: null, error: { message: 'read failed' } })
        ok({ data: rows.filter(r => (r.passport_number || r.passport_expiry) && r.end && r.end < cut).slice(0, limit), error: null })
      },
    }
    return q
  } }
}
const row = (id: string, end: string | null, over: Partial<Row> = {}): Row => ({ id, first_name: `Made-up ${id}`, passport_number: 'X-MADE-UP', passport_expiry: '2030-01-01', end, ...over })

describe('typed passport details', () => {
  it('are kept 30 days after the last day, and gone on the 31st', () => {
    expect(passportCutoff('2027-03-31')).toBe('2027-03-01')
  })
  it('clears both fields of old trips only, and keeps the names', async () => {
    const rows = [row('old', '2027-02-28'), row('day30', '2027-03-01'), row('coming', '2027-06-01'), row('undated', null), row('expiry-only', '2026-01-01', { passport_number: null })]
    expect(await clearOldPassportDetails(fake(rows), '2027-03-31')).toEqual({ cleared: 2, error: null })
    expect(rows.filter(r => !r.passport_number && !r.passport_expiry).map(r => r.id)).toEqual(['old', 'expiry-only'])
    expect(rows.every(r => r.first_name.startsWith('Made-up'))).toBe(true)
  })
  it('goes on past the first page', async () => {
    const rows = Array.from({ length: 1203 }, (_, i) => row(`p${i}`, '2026-01-01'))
    expect((await clearOldPassportDetails(fake(rows), '2027-03-31')).cleared).toBe(1203)
  })
  it('says when it could not', async () => {
    expect(await clearOldPassportDetails(fake([row('a', '2026-01-01')], { read: true }), '2027-03-31')).toEqual({ cleared: 0, error: 'read failed' })
    expect(await clearOldPassportDetails(fake([row('a', '2026-01-01')], { write: true }), '2027-03-31')).toEqual({ cleared: 0, error: 'write failed' })
  })
})
