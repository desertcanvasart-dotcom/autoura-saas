import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'
import { siteKey, companySites, canEditSite, type MapSiteRow } from '@/lib/maps/sites'

// The shared list of where sites are (docs/integrations/LOCATIONS.md, stage B; migration 496).

const T = 'tenant-a', OTHER = 'tenant-b'
const row = (p: Partial<MapSiteRow> & { name: string; city: string }): MapSiteRow => ({
  match_key: siteKey(p.name, p.city), lat: null, lng: null, position_source: null, set_by_tenant: null, ...p,
})

describe('siteKey', () => {
  it('matches the same site written differently', () => {
    expect(siteKey('Tombs Of The Nobles – El Khokha', 'Luxor')).toBe(siteKey('tombs of the nobles -  el khokha ', ' luxor'))
    expect(siteKey('Karnak Temple', 'Luxor')).toBe(siteKey('KARNAK   TEMPLE', 'LUXOR'))
  })
  it('keeps the city apart', () => {
    expect(siteKey('Old Market', 'Aswan')).not.toBe(siteKey('Old Market', 'Luxor'))
  })
})

describe('canEditSite', () => {
  it('anyone may place a site no one has placed', () => {
    expect(canEditSite(null, T, false)).toBe(true)
    expect(canEditSite({ lat: null, set_by_tenant: OTHER }, T, false)).toBe(true)
  })
  it('a company may move only its own pin; Autoura may move any', () => {
    expect(canEditSite({ lat: 25.7, set_by_tenant: T }, T, false)).toBe(true)
    expect(canEditSite({ lat: 25.7, set_by_tenant: OTHER }, T, false)).toBe(false)
    expect(canEditSite({ lat: 25.7, set_by_tenant: null }, T, false)).toBe(false)
    expect(canEditSite({ lat: 25.7, set_by_tenant: OTHER }, T, true)).toBe(true)
  })
})

describe('companySites', () => {
  const lines = [
    { attraction_name: 'Karnak Temple', city: 'Luxor' },
    { attraction_name: 'Karnak  temple', city: 'luxor' }, // a second rate line for the same site
    { attraction_name: 'Luxor Temple', city: 'Luxor' },
    { attraction_name: 'Philae', city: 'Aswan' },
    { attraction_name: '  ', city: 'Aswan' },
  ]
  const rows = [
    row({ name: 'Karnak Temple', city: 'Luxor', lat: 25.7188, lng: 32.6573, position_source: 'pin', set_by_tenant: null }),
    row({ name: 'Philae', city: 'Aswan', lat: 24.0255, lng: 32.8844, position_source: 'search', set_by_tenant: T }),
    row({ name: 'Somebody Else Site', city: 'Cairo', lat: 30, lng: 31, position_source: 'pin', set_by_tenant: OTHER }),
  ]
  const sites = companySites(lines, rows, T, false)

  it('lists each of the company\'s sites once, and only theirs', () => {
    expect(sites.map(s => s.name)).toEqual(['Philae', 'Karnak Temple', 'Luxor Temple'])
  })
  it('adds the shared position and who placed it', () => {
    const karnak = sites.find(s => s.name === 'Karnak Temple')!
    expect(karnak).toMatchObject({ lat: 25.7188, placed_by: 'shared', can_edit: false })
    expect(sites.find(s => s.name === 'Philae')).toMatchObject({ placed_by: 'you', can_edit: true })
    expect(sites.find(s => s.name === 'Luxor Temple')).toMatchObject({ lat: null, placed_by: null, can_edit: true })
  })
})

describe('the sites API keeps the rules', () => {
  const route = fs.readFileSync(path.join(process.cwd(), 'app/api/maps/sites/route.ts'), 'utf8')
  it('checks the company sells the site, and who may move it', () => {
    expect(route).toContain("That site is not in your entrance fees.")
    expect(route).toContain('canEditSite(')
    expect(route).toContain("roleDenied(auth.role, 'manage')")
  })
  it('only Autoura sees every company\'s sites', () => {
    expect(route).toMatch(/if \(all && !superAdmin\)/)
  })
})

describe('migration 496', () => {
  let db: PGlite
  const sql = () => fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/496_map_sites.sql'), 'utf8')
  beforeAll(async () => {
    db = new PGlite()
    await db.exec(`create table tenants (id uuid primary key);`)
    await db.exec(sql())
  })
  it('one row per site, with a full position or none', async () => {
    await db.exec(`insert into map_sites (name, city, match_key, lat, lng, position_source) values ('Karnak', 'Luxor', 'karnak|luxor', 25.7, 32.6, 'pin')`)
    await db.exec(`insert into map_sites (name, city, match_key) values ('Philae', 'Aswan', 'philae|aswan')`)
    await expect(db.exec(`insert into map_sites (name, city, match_key) values ('Karnak', 'Luxor', 'karnak|luxor')`)).rejects.toThrow()
    await expect(db.exec(`insert into map_sites (name, city, match_key, lat) values ('x', 'y', 'x|y', 25)`)).rejects.toThrow()
    await expect(db.exec(`insert into map_sites (name, city, match_key, lat, lng, position_source) values ('x', 'y', 'x|y', 25, 32, 'google')`)).rejects.toThrow()
  })
  it('holds no price and no company name', async () => {
    const cols = (await db.query<{ column_name: string }>(`select column_name from information_schema.columns where table_name = 'map_sites'`)).rows.map(r => r.column_name)
    expect(cols.some(c => /rate|price|cost|fee/.test(c))).toBe(false)
  })
  it('can run twice', async () => {
    await db.exec(sql())
  })
})
