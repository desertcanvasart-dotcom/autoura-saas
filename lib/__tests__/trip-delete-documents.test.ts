import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { splitTripDocuments, evaluateDeleteGuard } from '@/lib/delete-guard'

// A deleted trip used to leave its supplier documents behind, unlinked
// (the link is ON DELETE SET NULL). Owner, 21 Dec 2026: drafts go with the
// trip; a document a supplier has seen stops the delete.

describe('splitTripDocuments', () => {
  it('drafts go, anything sent stays and is counted', () => {
    const r = splitTripDocuments([
      { id: 'a', status: 'draft' },
      { id: 'b', status: 'confirmed' },
      { id: 'c', status: 'sent' },
      { id: 'd', status: null },
      { id: 'e', status: 'Draft' },
      { id: 'f', status: 'cancelled' },
    ])
    expect(r.draftIds).toEqual(['a', 'd', 'e'])
    expect(r.keptCount).toBe(3)
  })

  it('a trip with only drafts may be deleted', () => {
    const r = splitTripDocuments([{ id: 'a', status: 'draft' }])
    const g = evaluateDeleteGuard('itinerary', [{ label: 'docs', count: r.keptCount }])
    expect(g.ok).toBe(true)
  })

  it('a confirmed document blocks the delete', () => {
    const r = splitTripDocuments([{ id: 'a', status: 'confirmed' }, { id: 'b', status: 'draft' }])
    const g = evaluateDeleteGuard('itinerary', [{ label: `${r.keptCount} sent or confirmed supplier document(s)`, count: r.keptCount }])
    expect(g.ok).toBe(false)
    if (!g.ok) expect(g.message).toContain('1 sent or confirmed supplier document(s)')
  })

  it('a failed document lookup blocks rather than reading as none', () => {
    const r = splitTripDocuments([])
    const g = evaluateDeleteGuard('itinerary', [{ label: 'docs', count: r.keptCount, error: { message: 'timeout' } }])
    expect(g.ok).toBe(false)
    if (!g.ok) expect(g.kind).toBe('error')
  })
})

describe('trip DELETE route', () => {
  const src = readFileSync('app/api/itineraries/[id]/route.ts', 'utf8')
  const del = src.slice(src.indexOf('export async function DELETE'))

  it('checks the trip’s supplier documents before deleting', () => {
    expect(del).toMatch(/from\('supplier_documents'\)\.select\('id, status'\)\.eq\('itinerary_id', id\)/)
    expect(del).toContain('error: documents.error')
  })

  it('removes the drafts by id only after the trip itself is deleted', () => {
    const tripDelete = del.indexOf(".from('itineraries').delete()")
    const draftDelete = del.indexOf(".delete().in('id', tripDocs.draftIds)")
    expect(tripDelete).toBeGreaterThan(0)
    expect(draftDelete).toBeGreaterThan(tripDelete)
  })
})
