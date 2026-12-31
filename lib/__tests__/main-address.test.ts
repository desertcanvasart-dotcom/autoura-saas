import { describe, it, expect, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { mainAddressRedirect } from '../main-address'

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: null }, error: null }) } }),
}))
import { middleware } from '@/middleware'

const APP = 'https://getautoura.net'
const go = (host: string, path = '/', method = 'GET') => {
  const u = new URL(path, 'https://x')
  return mainAddressRedirect({ method, host, pathname: u.pathname, search: u.search }, APP)
}

describe('www goes to the main address', () => {
  it('to the same page, with what follows the "?"', () => {
    expect(go('www.getautoura.net')).toBe(`${APP}/`)
    expect(go('WWW.getautoura.net:443', '/settings/whatsapp?tab=1')).toBe(`${APP}/settings/whatsapp?tab=1`)
    expect(go('www.getautoura.net', '/q/some-token')).toBe(`${APP}/q/some-token`)
  })

  it('the main address and every other one stay', () => {
    for (const host of ['getautoura.net', 'trips.travel2egypt.org', 'www.travel2egypt.org', 'www.getautoura.net.evil.com', 'localhost:3000', '']) {
      expect(go(host, '/login')).toBeNull()
    }
  })

  it('leaves API calls, form posts and the service worker alone', () => {
    expect(go('www.getautoura.net', '/api/whatsapp/webhook')).toBeNull()
    expect(go('www.getautoura.net', '/login', 'POST')).toBeNull()
    expect(go('www.getautoura.net', '/sw.js')).toBeNull()
  })

  it('never leaves the main address, whatever the path', () => {
    const to = mainAddressRedirect({ method: 'GET', host: 'www.getautoura.net', pathname: '//evil.com', search: '' }, APP)
    expect(new URL(to!).host).toBe('getautoura.net')
  })

  it('the middleware does it before sign-in is asked for', async () => {
    const ask = (host: string) => middleware(new NextRequest('https://internal/settings/whatsapp?a=1', { headers: { host } }))
    const moved = await ask('www.getautoura.net')
    expect(moved.status).toBe(301)
    expect(moved.headers.get('location')).toBe(`${APP}/settings/whatsapp?a=1`)
    expect((await ask('getautoura.net')).headers.get('location') ?? '').not.toContain('getautoura.net/settings')
  })
})
