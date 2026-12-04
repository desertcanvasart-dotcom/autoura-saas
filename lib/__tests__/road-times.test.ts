import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'
import { roadPair, roadTime, formatDriveTime, parseMinutes, parseRoadInput, roadCityName } from '@/lib/maps/road-times'
import { EGYPT_ROAD_TIMES } from '@/lib/constants/egypt-road-times'

// Road distance and driving time between cities (docs/integrations/LOCATIONS.md, stage D; migration 497).

describe('roadPair', () => {
  it('is one row whichever way round, and knows city aliases', () => {
    expect(roadPair('Luxor', 'Aswan')).toEqual(['aswan', 'luxor'])
    expect(roadPair('aswan', 'LUXOR')).toEqual(['aswan', 'luxor'])
    expect(roadCityName('rashid')).toBe('Rosetta')
  })
})

describe('roadTime', () => {
  it('the company\'s own figure wins', () => {
    const t = roadTime('Luxor', 'Aswan', [{ city_a: 'aswan', city_b: 'luxor', km: 230, minutes: 220 }])
    expect(t).toEqual({ km: 230, minutes: 220, source: 'yours' })
  })
  it('then the shared map figure, the same both ways', () => {
    const t = roadTime('Luxor', 'Aswan')!
    expect(t.source).toBe('osm')
    expect(roadTime('Aswan', 'Luxor')).toEqual(t)
    // Luxor–Aswan is about 210–240 km by the Nile road.
    expect(t.km).toBeGreaterThan(190)
    expect(t.km).toBeLessThan(260)
  })
  it('nothing for a city it can\'t place, or the same city twice', () => {
    expect(roadTime('Luxor', 'Atlantis')).toBeNull()
    expect(roadTime('Luxor', 'luxor')).toBeNull()
  })
})

describe('the shared table', () => {
  it('has a figure for most pairs, each sane', () => {
    const entries = Object.entries(EGYPT_ROAD_TIMES)
    expect(entries.length).toBeGreaterThan(800)
    for (const [key, [km, min]] of entries) {
      const [a, b] = key.split('|')
      expect(a < b, key).toBe(true)
      expect(km, key).toBeGreaterThan(0)
      expect(min, key).toBeGreaterThan(0)
      expect(km / (min / 60), key).toBeLessThan(130) // nobody averages over 130 km/h
    }
  })
  it('Cairo–Alexandria is about 220 km', () => {
    const [km] = EGYPT_ROAD_TIMES['alexandria|cairo']
    expect(km).toBeGreaterThan(190)
    expect(km).toBeLessThan(250)
  })
})

describe('reading what a person types', () => {
  it('takes 3:25, 3h25, 3h and plain minutes', () => {
    expect(parseMinutes('3:25')).toBe(205)
    expect(parseMinutes('3h25')).toBe(205)
    expect(parseMinutes('3h')).toBe(180)
    expect(parseMinutes('205')).toBe(205)
    expect(parseMinutes('3:75')).toBeNull()
    expect(parseMinutes('soon')).toBeNull()
  })
  it('shows times the way people say them', () => {
    expect(formatDriveTime(205)).toBe('3h25')
    expect(formatDriveTime(180)).toBe('3h')
    expect(formatDriveTime(45)).toBe('45 min')
  })
  it('checks a figure before keeping it', () => {
    expect(parseRoadInput({ from: 'Luxor', to: 'Aswan', km: '230', time: '3:40' })).toEqual({ ok: true, value: { city_a: 'aswan', city_b: 'luxor', km: 230, minutes: 220 } })
    expect(parseRoadInput({ from: 'Luxor', to: 'Luxor', km: 1, time: 1 }).ok).toBe(false)
    expect(parseRoadInput({ from: 'Luxor', to: 'Aswan', km: -3, time: '3:00' }).ok).toBe(false)
    expect(parseRoadInput({ from: 'Luxor', to: 'Aswan', km: 230, time: 'later' }).ok).toBe(false)
  })
})

describe('migration 497', () => {
  let db: PGlite
  const sql = () => fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/497_road_times.sql'), 'utf8')
  beforeAll(async () => {
    db = new PGlite()
    await db.exec(`create table tenants (id uuid primary key); create role authenticated; create role service_role;
      create function get_user_tenant_id() returns uuid language sql as 'select null::uuid';
      insert into tenants values ('00000000-0000-0000-0000-000000000001');`)
    await db.exec(sql())
  })
  it('one row per pair per company, in alphabetical order, with sane figures', async () => {
    const t = `'00000000-0000-0000-0000-000000000001'`
    await db.exec(`insert into road_times (tenant_id, city_a, city_b, km, minutes) values (${t}, 'aswan', 'luxor', 230, 220)`)
    await expect(db.exec(`insert into road_times (tenant_id, city_a, city_b, km, minutes) values (${t}, 'aswan', 'luxor', 231, 221)`)).rejects.toThrow()
    await expect(db.exec(`insert into road_times (tenant_id, city_a, city_b, km, minutes) values (${t}, 'luxor', 'aswan', 230, 220)`)).rejects.toThrow()
    await expect(db.exec(`insert into road_times (tenant_id, city_a, city_b, km, minutes) values (${t}, 'cairo', 'giza', 0, 20)`)).rejects.toThrow()
  })
  it('can run twice', async () => {
    await db.exec(sql())
  })
})

describe('the day-trip check reads road distance', () => {
  it('Beni Suef–Fayoum is a drive apart by road, Cairo–Giza still is not', async () => {
    const { citiesFarApart } = await import('@/lib/pricing/day-trip')
    expect(citiesFarApart('Beni Suef', 'Fayoum')).toBe(true)
    expect(citiesFarApart('Cairo', 'Giza')).toBe(false)
    expect(citiesFarApart('Cairo', 'Alexandria')).toBe(true)
  })
})
