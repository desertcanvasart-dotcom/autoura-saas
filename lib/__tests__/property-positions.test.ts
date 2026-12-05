import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'
import { parsePositionText, positionFields, isShortMapLink } from '@/lib/maps/position'
import { shapeResults } from '@/lib/maps/search'
import { planPropertyCsv, type PropertyCsvRow } from '@/lib/suppliers/property-csv-plan'
import { PROPERTY_CSV_HEADERS, propertyCsvHeaderMap } from '@/lib/suppliers/property-csv-schema'

// Hotel and property positions (docs/integrations/LOCATIONS.md, stage B; migration 495).

describe('parsePositionText', () => {
  it('reads typed coordinates', () => {
    expect(parsePositionText('25.6872, 32.6396')).toEqual({ position: { lat: 25.6872, lng: 32.6396 }, source: 'typed' })
    expect(parsePositionText('25.6872 32.6396')?.position).toEqual({ lat: 25.6872, lng: 32.6396 })
  })
  it("prefers a Google place's own point over the view's centre", () => {
    const url = 'https://www.google.com/maps/place/Winter+Palace/@25.70,32.63,17z/data=!3m1!4b1!4m9!3m8!1s0x0:0x0!8m2!3d25.6990543!4d32.6386721'
    expect(parsePositionText(url)).toEqual({ position: { lat: 25.699054, lng: 32.638672 }, source: 'link' })
  })
  it('reads @ centre, ?q= and OpenStreetMap links', () => {
    expect(parsePositionText('https://www.google.com/maps/@30.0444,31.2357,15z')?.position).toEqual({ lat: 30.0444, lng: 31.2357 })
    expect(parsePositionText('https://maps.google.com/?q=24.0889,32.8998')?.position).toEqual({ lat: 24.0889, lng: 32.8998 })
    expect(parsePositionText('https://www.openstreetmap.org/?mlat=29.9792&mlon=31.1342#map=16/29.9792/31.1342')?.position).toEqual({ lat: 29.9792, lng: 31.1342 })
  })
  it('refuses nonsense and out-of-range numbers', () => {
    expect(parsePositionText('Winter Palace Luxor')).toBeNull()
    expect(parsePositionText('95, 32')).toBeNull()
    expect(parsePositionText('')).toBeNull()
  })
  it('knows a short link hides its position', () => {
    expect(isShortMapLink('https://maps.app.goo.gl/abc123')).toBe(true)
    expect(parsePositionText('https://maps.app.goo.gl/abc123')).toBeNull()
  })
})

describe('positionFields', () => {
  it('leaves the position alone when the body does not mention it', () => {
    expect(positionFields({ name: 'x' })).toEqual({ ok: true })
  })
  it('clears it when both are blank', () => {
    expect(positionFields({ lat: null, lng: '' })).toEqual({ ok: true, value: { lat: null, lng: null, position_source: null, position_set_at: null } })
  })
  it('refuses half a position, out-of-range values and unknown sources', () => {
    expect(positionFields({ lat: 25, lng: null }).ok).toBe(false)
    expect(positionFields({ lat: 91, lng: 30 }).ok).toBe(false)
    expect(positionFields({ lat: 25, lng: 30, position_source: 'google' }).ok).toBe(false)
  })
  it('rounds to six decimals and stamps the time', () => {
    const r = positionFields({ lat: '25.12345678', lng: 32.1, position_source: 'search' })
    expect(r.ok && r.value).toMatchObject({ lat: 25.123457, lng: 32.1, position_source: 'search' })
    expect(r.ok && r.value?.position_set_at).toBeTruthy()
  })
})

describe('shapeResults (map search)', () => {
  it('keeps name, address and a rounded point; drops rows with no point', () => {
    expect(shapeResults([
      { name: 'Winter Palace', display_name: 'Winter Palace, Corniche, Luxor, Egypt', lat: '25.6990543', lon: '32.6386721', category: 'tourism', type: 'hotel' },
      { display_name: 'Broken', lat: 'x', lon: '1' },
    ])).toEqual([{ name: 'Winter Palace', address: 'Winter Palace, Corniche, Luxor, Egypt', lat: 25.699054, lng: 32.638672, kind: 'tourism · hotel' }])
    expect(shapeResults({ error: 'x' })).toEqual([])
  })
})

describe('properties CSV carries the position', () => {
  const plan = (rows: Array<Partial<PropertyCsvRow>>, existing = [{ id: 'p1', supplier_id: 's1', property_type: 'hotel', name: 'Winter Palace', lat: 25.699054, lng: 32.638672 }]) =>
    planPropertyCsv({
      rows: rows.map((r, i) => ({ row: i + 2, ...r })) as PropertyCsvRow[],
      tenantId: 't', suppliers: [{ id: 's1', name: 'Accor', supplier_code: 'S1', types: ['hotel'] }],
      existing, behaviorOf: k => k, accommodationVocab: [],
    })
  it('has Latitude and Longitude columns', () => {
    expect(PROPERTY_CSV_HEADERS).toEqual(expect.arrayContaining(['Latitude', 'Longitude']))
    expect(propertyCsvHeaderMap().lon).toBe('lng')
  })
  it('an unchanged position is left alone (a placed pin stays a pin)', () => {
    const r = plan([{ id: 'p1', supplier_code: 'S1', property_type: 'hotel', name: 'Winter Palace', lat: '25.699054', lng: '32.638672' } as never])
    expect(r.updates[0].patch).not.toHaveProperty('lat')
  })
  it('a changed position is written as an import, and emptying both takes it off the map', () => {
    const moved = plan([{ id: 'p1', supplier_code: 'S1', property_type: 'hotel', name: 'Winter Palace', lat: '25.7', lng: '32.64' } as never])
    expect(moved.updates[0].patch).toMatchObject({ lat: 25.7, lng: 32.64, position_source: 'import' })
    const cleared = plan([{ id: 'p1', supplier_code: 'S1', property_type: 'hotel', name: 'Winter Palace', lat: '', lng: '' } as never])
    expect(cleared.updates[0].patch).toMatchObject({ lat: null, lng: null, position_source: null })
  })
  it('refuses half a position', () => {
    const r = plan([{ id: 'p1', supplier_code: 'S1', property_type: 'hotel', name: 'Winter Palace', lat: '25.7', lng: '' } as never])
    expect(r.refused[0].reason).toMatch(/both latitude and longitude/)
  })
})

describe('migration 495', () => {
  let db: PGlite
  beforeAll(async () => {
    db = new PGlite()
    await db.exec(`create table supplier_properties (id serial primary key, name text);`)
    await db.exec(fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/495_property_positions.sql'), 'utf8'))
  })
  it('takes a full position or none', async () => {
    await db.exec(`insert into supplier_properties (name, lat, lng, position_source) values ('a', 25.7, 32.6, 'pin'), ('b', null, null, null)`)
    await expect(db.exec(`insert into supplier_properties (name, lat) values ('c', 25.7)`)).rejects.toThrow()
    await expect(db.exec(`insert into supplier_properties (name, lat, lng, position_source) values ('d', 95, 32, 'pin')`)).rejects.toThrow()
    await expect(db.exec(`insert into supplier_properties (name, lat, lng, position_source) values ('e', 25, 32, 'google')`)).rejects.toThrow()
  })
  it('can run twice', async () => {
    await db.exec(fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/495_property_positions.sql'), 'utf8'))
  })
})
