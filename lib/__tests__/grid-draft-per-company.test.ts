import { describe, it, expect } from 'vitest'
import {
  draftKeys,
  legacyDecision,
  settleLegacyDraft,
  LEGACY_DRAFT_KEYS,
  type BelongsCheck,
} from '@/app/pricing-grid/lib/draft-storage'

// The grid's unsaved trip was kept under one pair of keys for every company,
// so one company's draft (client details included) opened in another.
// Fixture ids only — no real data.

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  return {
    map,
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
  }
}

const ME = 'user-1'
const COMPANY_A = 'tenant-a'
const COMPANY_B = 'tenant-b'

const oldDraft = (config: Record<string, unknown>) => memoryStorage({
  [LEGACY_DRAFT_KEYS.config]: JSON.stringify({ clientName: 'Test Client', ...config }),
  [LEGACY_DRAFT_KEYS.days]: JSON.stringify([{ dayNumber: 1 }]),
})

const answers = (yes: boolean | undefined): BelongsCheck => async () => yes

describe('draft keys are per company and per person', () => {
  it('two companies never share a key', () => {
    const a = draftKeys(COMPANY_A, ME)
    const b = draftKeys(COMPANY_B, ME)
    expect(a.config).not.toBe(b.config)
    expect(a.days).not.toBe(b.days)
  })
  it('two people in one company never share a key', () => {
    expect(draftKeys(COMPANY_A, ME).config).not.toBe(draftKeys(COMPANY_A, 'user-2').config)
  })
  it('never the old shared keys', () => {
    const a = draftKeys(COMPANY_A, ME)
    expect(a.config).not.toBe(LEGACY_DRAFT_KEYS.config)
    expect(a.days).not.toBe(LEGACY_DRAFT_KEYS.days)
    expect(a.config).toContain(COMPANY_A)
  })
  it('refuses to build a key with no company', () => {
    expect(() => draftKeys('', ME)).toThrow()
    expect(() => draftKeys(COMPANY_A, '')).toThrow()
  })
  it('a draft written in company A is not found in company B', () => {
    const store = memoryStorage()
    store.setItem(draftKeys(COMPANY_A, ME).config, '{"clientName":"Test Client"}')
    expect(store.getItem(draftKeys(COMPANY_B, ME).config)).toBeNull()
  })
})

describe('an old shared draft', () => {
  it('with nothing that names its company is dropped', async () => {
    const store = oldDraft({})
    expect(await settleLegacyDraft(store, draftKeys(COMPANY_B, ME), ME, answers(true))).toBe('dropped')
    expect(store.map.size).toBe(0)
  })
  it('whose trip is another company\'s is dropped, not moved', async () => {
    const store = oldDraft({ itineraryId: 'trip-1' })
    expect(await settleLegacyDraft(store, draftKeys(COMPANY_B, ME), ME, answers(false))).toBe('dropped')
    expect(store.map.size).toBe(0)
  })
  it('whose client is another company\'s is dropped', async () => {
    const store = oldDraft({ clientId: 'client-1' })
    expect(await settleLegacyDraft(store, draftKeys(COMPANY_B, ME), ME, answers(false))).toBe('dropped')
    expect(store.map.size).toBe(0)
  })
  it('whose trip is this company\'s moves to this company\'s keys', async () => {
    const store = oldDraft({ itineraryId: 'trip-1' })
    const keys = draftKeys(COMPANY_A, ME)
    expect(await settleLegacyDraft(store, keys, ME, answers(true))).toBe('moved')
    expect(store.getItem(LEGACY_DRAFT_KEYS.config)).toBeNull()
    expect(store.getItem(LEGACY_DRAFT_KEYS.days)).toBeNull()
    expect(JSON.parse(store.getItem(keys.config) as string).itineraryId).toBe('trip-1')
    expect(store.getItem(keys.days)).not.toBeNull()
  })
  it('asks about the trip first, else the client', async () => {
    const asked: string[] = []
    const check: BelongsCheck = async (kind, id) => { asked.push(`${kind}:${id}`); return true }
    await settleLegacyDraft(oldDraft({ itineraryId: 'trip-1', clientId: 'client-1' }), draftKeys(COMPANY_A, ME), ME, check)
    await settleLegacyDraft(oldDraft({ clientId: 'client-1' }), draftKeys(COMPANY_A, ME), ME, check)
    expect(asked).toEqual(['itinerary:trip-1', 'client:client-1'])
  })
  it('made by someone else is dropped without asking', async () => {
    let asked = false
    const store = oldDraft({ itineraryId: 'trip-1', ownerId: 'user-2' })
    const out = await settleLegacyDraft(store, draftKeys(COMPANY_A, ME), ME, async () => { asked = true; return true })
    expect(out).toBe('dropped')
    expect(asked).toBe(false)
  })
  it('is left in place (and not shown) when the server cannot be asked', async () => {
    const store = oldDraft({ itineraryId: 'trip-1' })
    const keys = draftKeys(COMPANY_A, ME)
    expect(await settleLegacyDraft(store, keys, ME, answers(undefined))).toBe('kept')
    expect(store.getItem(keys.config)).toBeNull()
    expect(store.getItem(LEGACY_DRAFT_KEYS.config)).not.toBeNull()
  })
  it('does not overwrite a newer draft already kept for this company', async () => {
    const store = oldDraft({ itineraryId: 'trip-1' })
    const keys = draftKeys(COMPANY_A, ME)
    store.setItem(keys.config, '{"itineraryId":"trip-2"}')
    expect(await settleLegacyDraft(store, keys, ME, answers(true))).toBe('moved')
    expect(JSON.parse(store.getItem(keys.config) as string).itineraryId).toBe('trip-2')
    expect(store.getItem(LEGACY_DRAFT_KEYS.config)).toBeNull()
  })
  it('unreadable is dropped', async () => {
    const store = memoryStorage({ [LEGACY_DRAFT_KEYS.config]: '{not json' })
    expect(await settleLegacyDraft(store, draftKeys(COMPANY_A, ME), ME, answers(true))).toBe('dropped')
    expect(store.map.size).toBe(0)
  })
  it('none at all: nothing happens', async () => {
    const store = memoryStorage()
    expect(await settleLegacyDraft(store, draftKeys(COMPANY_A, ME), ME, answers(true))).toBe('none')
  })
  it('the decision alone', () => {
    expect(legacyDecision({}, ME, 'unasked')).toBe('drop')
    expect(legacyDecision({ itineraryId: 't' }, ME, true)).toBe('move')
    expect(legacyDecision({ itineraryId: 't' }, ME, false)).toBe('drop')
    expect(legacyDecision({ itineraryId: 't' }, ME, undefined)).toBe('keep')
    expect(legacyDecision({ itineraryId: 't', ownerId: 'user-2' }, ME, true)).toBe('drop')
  })
})
