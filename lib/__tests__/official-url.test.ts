import { describe, it, expect } from 'vitest'
import { RATE_TABLE_CONFIGS, validateImportData } from '@/lib/bulk-rate-service'
import { officialUrlWriteField, officialUrlPatch } from '@/lib/rates/official-url'

describe("an entrance fee's official price page (513)", () => {
  it('is written only when sent, so a database without the column is never asked for it', () => {
    expect(officialUrlWriteField({ city: 'Cairo' })).toEqual({ ok: true, fields: {} })
    expect(officialUrlPatch('', undefined)).toEqual({})
    expect(officialUrlPatch('', null)).toEqual({})
    expect(officialUrlPatch('https://a.example/', 'https://a.example/')).toEqual({})
  })
  it('can be set and cleared', () => {
    expect(officialUrlPatch(' https://a.example/x ', null)).toEqual({ official_url: 'https://a.example/x' })
    expect(officialUrlPatch('', 'https://a.example/')).toEqual({ official_url: null })
    expect(officialUrlWriteField({ official_url: ' https://a.example/x ' })).toEqual({ ok: true, fields: { official_url: 'https://a.example/x' } })
    expect(officialUrlWriteField({ official_url: '  ' })).toEqual({ ok: true, fields: { official_url: null } })
  })
  it.each(['javascript:alert(1)', 'data:text/html,x', 'example.org', 'https://u:p@example.org', 5, 'https://a.example/' + 'x'.repeat(2000)])('refuses %s', v => {
    expect(officialUrlWriteField({ official_url: v }).ok).toBe(false)
  })
})

describe('the attractions sheet', () => {
  const row = (official_url: string) => ({ service_code: 'E1', attraction_name: 'Site', city: 'Cairo', eur_rate: '5', official_url })
  it('carries the page, and checks it as the form does', () => {
    const check = (url: string) => validateImportData([row(url)], RATE_TABLE_CONFIGS.entrance_fees)
    expect(check('https://a.example/x').errors).toEqual([])
    expect(check('').errors).toEqual([])
    expect(check('javascript:alert(1)').errors).toMatchObject([{ column: 'official_url' }])
  })
})
