import { describe, it, expect } from 'vitest'
import { tripHost, tripHostSite, tripHostRedirect, isCustomerPath, customerLinkBase, pageAllowedOnHost } from '@/lib/customer-page/hosts'

// lib/customer-page/hosts.ts — a company's trip address (TRIP-PAGE.md §5, §8).

describe('trip addresses', () => {
  it('trips.<site> only; port and case ignored', () => {
    expect(tripHost('trips.travel2egypt.org')).toBe('trips.travel2egypt.org')
    expect(tripHost('TRIPS.Travel2Egypt.org:443')).toBe('trips.travel2egypt.org')
    expect(tripHost('getautoura.net')).toBeNull()
    expect(tripHost('www.getautoura.net')).toBeNull()
    expect(tripHost('localhost:3000')).toBeNull()
    expect(tripHost('autoura-production.up.railway.app')).toBeNull()
    expect(tripHost('trips.')).toBeNull()
  })
  it('the rest goes to the company site', () => {
    expect(tripHostSite('trips.travel2egypt.org')).toBe('https://travel2egypt.org/')
  })
})

describe('what a trip address serves', () => {
  it('customer pages, their APIs and assets stay', () => {
    for (const p of ['/q/abc', '/api/q/abc/messages', '/share/abc', '/api/share/abc/messages', '/portal/abc', '/api/portal/abc/x', '/_next/static/a.js', '/robots.txt', '/favicon.ico']) {
      expect(isCustomerPath(p)).toBe(true)
      expect(tripHostRedirect('trips.travel2egypt.org', p)).toBeNull()
    }
  })
  it('everything else redirects: home, login, app, other APIs', () => {
    for (const p of ['/', '/login', '/dashboard', '/quotes/b2c/x', '/api/quotes/b2c/x/page-link', '/pricing', '/q', '/sitemap.xml']) {
      expect(tripHostRedirect('trips.travel2egypt.org', p)).toBe('https://travel2egypt.org/')
    }
  })
  it('the app\'s own address is untouched', () => {
    expect(tripHostRedirect('getautoura.net', '/dashboard')).toBeNull()
  })
})

describe('links and ownership', () => {
  it('links use the company\'s trip address when it has a valid one', () => {
    expect(customerLinkBase({ pageHost: 'trips.travel2egypt.org' }, 'https://getautoura.net')).toBe('https://trips.travel2egypt.org')
    expect(customerLinkBase({ pageHost: 'evil.example.com' }, 'https://getautoura.net/')).toBe('https://getautoura.net')
    expect(customerLinkBase(null, 'https://getautoura.net')).toBe('https://getautoura.net')
  })
  it('on a trip address, only that company\'s pages open', () => {
    expect(pageAllowedOnHost('trips.travel2egypt.org', { pageHost: 'trips.travel2egypt.org' })).toBe(true)
    expect(pageAllowedOnHost('trips.travel2egypt.org', { pageHost: 'trips.sawatours.com' })).toBe(false)
    expect(pageAllowedOnHost('trips.travel2egypt.org', null)).toBe(false)
    expect(pageAllowedOnHost('getautoura.net', null)).toBe(true)
  })
})
