// ============================================
// Generate's untouched drafts, brought in step with the trip on opening
// ============================================
// A draft Generate made that nobody has edited is the trip's to change
// (plan-supplier-documents: isUntouchedDraft). The Documents pages update
// those on opening, so a draft is never shown out of step with its trip:
// a fix to how documents are made reaches the drafts already there. Only
// updates: creating or cancelling a document still waits for Sync.
// Viewers are refused by the route (staff and up); that is not an error.

export interface RefreshedDrafts { updated: number; numbers: string[] }

const NONE: RefreshedDrafts = { updated: 0, numbers: [] }

export async function refreshDrafts(itineraryId: string, post: typeof fetch = fetch): Promise<RefreshedDrafts> {
  try {
    const res = await post(`/api/itineraries/${encodeURIComponent(itineraryId)}/generate-documents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ only: 'outdated' }),
    })
    if (!res.ok) return NONE
    const json = (await res.json().catch(() => null)) as { updated?: unknown; updatedNumbers?: unknown } | null
    const updated = Number(json?.updated) || 0
    const numbers = Array.isArray(json?.updatedNumbers) ? json!.updatedNumbers.map(String).filter(Boolean) : []
    return { updated, numbers }
  } catch {
    return NONE
  }
}

/** "SO-2026-0034 was updated to match the trip." */
export function refreshedNote(r: RefreshedDrafts): string | null {
  if (r.updated === 0) return null
  const names = r.numbers.length ? r.numbers.join(', ') : `${r.updated} draft${r.updated === 1 ? '' : 's'}`
  return `${names} ${r.updated === 1 ? 'was' : 'were'} updated to match the trip.`
}
