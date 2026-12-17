import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { reloadIfUpdated } from '@/lib/reload-after-update'

const OLD = 'a'.repeat(40), NEW = 'b'.repeat(40)
const store = new Map<string, string>()
const reload = vi.fn()
const live = (sha: unknown) => vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({ sha }) })))

beforeEach(() => {
  store.clear(); reload.mockClear()
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) } })
})
afterEach(() => vi.unstubAllGlobals())

it('reloads a crashed page once when a newer version is live', async () => {
  live(NEW)
  expect(await reloadIfUpdated(OLD, reload)).toBe(true)
  expect(await reloadIfUpdated(OLD, reload)).toBe(false)
  expect(reload).toHaveBeenCalledTimes(1)
  // The next update gets its own reload.
  live('c'.repeat(40))
  expect(await reloadIfUpdated(OLD, reload)).toBe(true)
})

it('leaves the error on screen when the page is the newest, or nobody knows', async () => {
  live(NEW); await reloadIfUpdated(NEW, reload); await reloadIfUpdated('', reload)
  live('unknown'); await reloadIfUpdated(OLD, reload)
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') })); await reloadIfUpdated(OLD, reload)
  expect(reload).not.toHaveBeenCalled()
})

it('never reloads when it cannot remember that it did', async () => {
  live(NEW)
  vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => { throw new Error('blocked') } })
  expect(await reloadIfUpdated(OLD, reload)).toBe(false)
  expect(reload).not.toHaveBeenCalled()
})
