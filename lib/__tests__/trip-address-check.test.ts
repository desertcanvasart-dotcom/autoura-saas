import { describe, it, expect, vi } from 'vitest'

const safe = vi.hoisted(() => ({ ok: true }))
vi.mock('@/lib/ssrf-guard', () => ({ checkPublicHttpUrl: vi.fn(async () => safe) }))

import { checkTripAddress, TRIP_HOST_SERVICE } from '@/lib/customer-page/address-check'

const HOST = 'trips.example.org'
const answer = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

describe('checkTripAddress', () => {
  it('passes when this app answers on that same address', async () => {
    expect(await checkTripAddress(HOST, answer({ service: TRIP_HOST_SERVICE, host: HOST }))).toEqual({ ok: true })
  })

  it('opens only the check path, over https, without following redirects', async () => {
    const f = answer({ service: TRIP_HOST_SERVICE, host: HOST })
    await checkTripAddress(HOST, f)
    const [url, init] = (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]
    expect(url).toBe('https://trips.example.org/api/q/host-check')
    expect(init.redirect).toBe('manual')
  })

  it('an address with no DNS record, or one pointing inside a network, is refused before any request', async () => {
    safe.ok = false
    const f = answer({})
    const got = await checkTripAddress(HOST, f)
    safe.ok = true
    expect(got.ok).toBe(false)
    expect(f).not.toHaveBeenCalled()
  })

  it('no https yet (certificate or domain not ready) is refused', async () => {
    const f = vi.fn(async () => { throw new Error('cert') }) as unknown as typeof fetch
    const got = await checkTripAddress(HOST, f)
    expect(got).toMatchObject({ ok: false })
    expect((got as { reason: string }).reason).toContain("can't be opened over https")
  })

  it('another website, a redirect, or this app under another name is refused', async () => {
    for (const f of [
      answer('<html>', 200),
      answer({}, 301),
      answer({ service: TRIP_HOST_SERVICE, host: 'getautoura.net' }),
    ]) {
      expect((await checkTripAddress(HOST, f)).ok).toBe(false)
    }
  })
})
