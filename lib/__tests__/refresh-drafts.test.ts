import { describe, it, expect, vi } from 'vitest'
import { refreshDrafts, refreshedNote } from '@/lib/documents/refresh-drafts'
import { documentHash, syncSupplierDocuments, updatesOnly, type PlanDay } from '@/lib/documents/plan-supplier-documents'

// Drafts made before a fix kept the old figures until someone pressed Sync
// (a EUR service order after documents moved to the supplier's EGP).
describe('untouched drafts brought in step on opening', () => {
  const line = (name: string, original: number) => ({
    service_type: 'entrance_fee', service_name: name, description: `[pricing-grid:entrance_fees] ${name}`, supplier_id: null,
    quantity: 5, supplier_currency: 'EGP', supplier_cost_original: original, exchange_rate_used: 0.02, total_cost: original * 0.02 * 5,
  })
  const days: PlanDay[] = [{ day_number: 1, date: '2027-01-03', city: 'Cairo', overnight_city: null, services: [line('Saqqara', 600), line('Memphis', 220)] }]
  const itinerary = { id: 'it1', client_name: 'Demo', num_adults: 5, currency: 'EUR', start_date: '2027-01-03' }
  const sync = (existing: never[]) => syncSupplierDocuments({ tenantId: 't1', itinerary, days, suppliers: {}, existing, documentTypes: null })

  it('only the updates: nothing is created or cancelled without a click', () => {
    const [made] = sync([]).create
    // The draft as it was made before: in the quote's EUR.
    const old = { ...made, id: 'd1', document_number: 'SO-1', currency: 'EUR', total_cost: 82, services: (made.services as Array<Record<string, unknown>>).map(s => ({ ...s, total_cost: 1 })) }
    old.synced_hash = documentHash(old as never)
    const plan = updatesOnly({ ...sync([old as never]), create: [{} as never], retire: [{ id: 'x', document_number: null, supplier_name: null }] })
    expect(plan.create).toEqual([])
    expect(plan.retire).toEqual([])
    expect(plan.update).toHaveLength(1)
    expect(plan.update[0].fields).toMatchObject({ currency: 'EGP', total_cost: 4100 })
  })

  it('asks the route for updates only, and says which were updated', async () => {
    const post = vi.fn(async () => new Response(JSON.stringify({ success: true, updated: 1, updatedNumbers: ['SO-2026-0034'] })))
    const done = await refreshDrafts('it 1', post as never)
    expect(post).toHaveBeenCalledWith('/api/itineraries/it%201/generate-documents', expect.objectContaining({ method: 'POST', body: '{"only":"outdated"}' }))
    expect(refreshedNote(done)).toBe('SO-2026-0034 was updated to match the trip.')
  })

  it('a viewer refused, or the network down, is nothing updated, not an error', async () => {
    expect(await refreshDrafts('i', (async () => new Response('{}', { status: 403 })) as never)).toEqual({ updated: 0, numbers: [] })
    expect(await refreshDrafts('i', (async () => { throw new Error('down') }) as never)).toEqual({ updated: 0, numbers: [] })
    expect(refreshedNote({ updated: 0, numbers: [] })).toBeNull()
    expect(refreshedNote({ updated: 2, numbers: [] })).toBe('2 drafts were updated to match the trip.')
  })
})
