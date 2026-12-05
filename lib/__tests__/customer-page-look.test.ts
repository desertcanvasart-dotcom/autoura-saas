import { describe, it, expect } from 'vitest'
import { resolveCustomerLook, lookCssVars, waDigits, storedLookSchema, DEFAULT_LOOK } from '@/lib/customer-page/look'

// lib/customer-page/look.ts — the company's website look on its customer pages.

const tenant = (over: Record<string, unknown> = {}) => ({
  company_name: 'Travel2Egypt', logo_url: null, primary_color: '#2d3b2d', secondary_color: '#263A29',
  contact_email: 'info@example.org', company_phone: '+20 108 091 6066', company_website: 'https://travel2egypt.org/',
  customer_page: null, ...over,
})

describe('resolveCustomerLook', () => {
  it('with nothing set: the company colour and website, the default faces', () => {
    const look = resolveCustomerLook({ tenant: tenant() })
    expect(look.companyName).toBe('Travel2Egypt')
    expect(look.palette.primary).toBe('#2d3b2d')
    expect(look.palette.accent).toBe('#263A29')
    expect(look.palette.surface).toBe(DEFAULT_LOOK.palette.surface)
    expect(look.fonts).toEqual(DEFAULT_LOOK.fonts)
    expect(look.websiteUrl).toBe('https://travel2egypt.org/')
    expect(look.email).toBe('info@example.org')
  })

  it('the stored look wins, field by field', () => {
    const look = resolveCustomerLook({
      tenant: tenant({
        customer_page: {
          palette: { primary: '#14243b', surface: '#faf6ec' },
          fonts: { display: 'cormorant', body: 'source_serif', ui: 'dm_sans' },
          corners: 'square',
          logoUrl: 'https://travel2egypt.org/brand/T2E-light-bg.svg',
          nav: [{ label: 'Day Tours', url: 'https://travel2egypt.org/day-tours' }],
        },
      }),
    })
    expect(look.palette.primary).toBe('#14243b')
    expect(look.palette.surface).toBe('#faf6ec')
    expect(look.palette.accent).toBe('#263A29') // not stored: the company's
    expect(look.fonts).toEqual({ display: 'cormorant', body: 'source_serif', ui: 'dm_sans' })
    expect(look.corners).toBe('square')
    expect(look.logoUrl).toBe('https://travel2egypt.org/brand/T2E-light-bg.svg')
    expect(look.nav).toHaveLength(1)
    expect(lookCssVars(look)['--cp-radius']).toBe('0px')
  })

  it('then the Publish site brand, before the company colour', () => {
    const look = resolveCustomerLook({
      tenant: tenant(),
      publishBrand: { palette: { primary: '#111c44', accent: '#a78bfa', ink: '#0b1020', surface: '#ffffff' }, fontPair: 'editorial' },
    })
    expect(look.palette.primary).toBe('#111c44')
    expect(look.palette.ink).toBe('#0b1020')
    expect(look.fonts.display).toBe('playfair')
    expect(look.fonts.body).toBe('source_sans')
  })

  it('a bad stored value falls back instead of breaking the page', () => {
    const look = resolveCustomerLook({
      tenant: tenant({
        customer_page: {
          palette: { primary: 'red', ink: '#000000' },
          fonts: { display: 'Comic Sans' },
          logoUrl: 'http://insecure.example/logo.png',
          nav: 'not a list',
          corners: 'wobbly',
        },
      }),
    })
    expect(look.palette.primary).toBe('#2d3b2d')
    expect(look.palette.ink).toBe('#000000')
    expect(look.fonts.display).toBe(DEFAULT_LOOK.fonts.display)
    expect(look.logoUrl).toBeNull()
    expect(look.nav).toEqual([])
    expect(look.corners).toBe(DEFAULT_LOOK.corners)
  })

  it('never throws on a missing company', () => {
    expect(resolveCustomerLook({ tenant: null }).companyName).toBe('')
  })
})

describe('storedLookSchema (what Settings saves)', () => {
  it('refuses an unknown field, a sixth header link, and http addresses', () => {
    expect(storedLookSchema.strict().safeParse({ colour: '#fff' }).success).toBe(false)
    const link = { label: 'x', url: 'https://example.org' }
    expect(storedLookSchema.safeParse({ nav: Array(6).fill(link) }).success).toBe(false)
    expect(storedLookSchema.safeParse({ websiteUrl: 'http://example.org' }).success).toBe(false)
    expect(storedLookSchema.safeParse({ nav: Array(5).fill(link) }).success).toBe(true)
  })
})

describe('waDigits', () => {
  it('a number wa.me can open, or nothing', () => {
    expect(waDigits('+20 155 177 2258')).toBe('201551772258')
    expect(waDigits('call us')).toBeNull()
  })
  it('a local number (no country code) gives no link; 00 is international', () => {
    expect(waDigits('01067417040')).toBeNull()
    expect(waDigits('0020 155 177 2258')).toBe('201551772258')
  })
})
