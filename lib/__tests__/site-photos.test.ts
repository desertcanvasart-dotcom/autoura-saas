import { describe, it, expect } from 'vitest'
import { daySitePhotos, isSiteLine, MAX_DAY_PHOTOS, type PhotoLine, type SitePhotoRow } from '@/lib/maps/site-photos'
import { siteKey } from '@/lib/maps/sites'

const photo = (name: string, city: string, url = `https://x.supabase.co/storage/v1/object/public/site-photos/t1/${name.replace(/\W/g, '')}-${city}.jpg`): SitePhotoRow =>
  ({ match_key: siteKey(name, city), name, city, image_url: url })
const fee = (dayNumber: number, name: string): PhotoLine => ({ dayNumber, type: 'entrance_fee', kind: 'entrance_fees', name })
const cities: Record<number, string> = { 2: 'Cairo', 5: 'Aswan', 7: 'Abu Simbel' }
const city = (n: number) => cities[n] ?? null

describe('site photos on the days that visit them', () => {
  it('shows each day the photos of the sites its tickets name', () => {
    const photos = [photo('Philae Temple', 'Aswan'), photo('Giza Plateau', 'Giza'), photo('Karnak Temple', 'Luxor')]
    const got = daySitePhotos([fee(2, 'Giza Plateau'), fee(2, 'Khan El Khalili'), fee(5, 'Philae Temple'), fee(5, 'Unfinished Obelisk')], city, photos)
    expect(got.get(2)).toEqual([{ name: 'Giza Plateau', url: photos[1].image_url }])
    expect(got.get(5)).toEqual([{ name: 'Philae Temple', url: photos[0].image_url }])
    expect(got.has(7)).toBe(false)
  })

  it('matches the name whatever the case or a trailing detail, even when the day is in another city', () => {
    const p = photo('Giza Plateau', 'Giza')
    expect(daySitePhotos([fee(2, 'giza plateau (EUR)')], city, [p]).get(2)).toEqual([{ name: 'Giza Plateau', url: p.image_url }])
  })

  it('two sites of one name: the one in the day city wins', () => {
    const a = photo('Museum', 'Luxor'), b = photo('Museum', 'Aswan')
    expect(daySitePhotos([fee(5, 'Museum')], city, [a, b]).get(5)?.[0].url).toBe(b.image_url)
  })

  it('only ticket lines, once each, at most a few a day', () => {
    const many = Array.from({ length: 6 }, (_, i) => photo(`Site ${i}`, 'Aswan'))
    const lines = [...many.map(p => fee(5, p.name)), fee(5, 'Site 0'), { dayNumber: 5, type: 'transport', kind: 'route', name: 'Site 1' }]
    expect(daySitePhotos(lines, city, many).get(5)).toHaveLength(MAX_DAY_PHOTOS)
    expect(daySitePhotos([{ dayNumber: 5, type: 'transport', kind: null, name: 'Site 1' }], city, many).size).toBe(0)
  })

  it('never shows an address that is not https', () => {
    expect(daySitePhotos([fee(5, 'Philae Temple')], city, [photo('Philae Temple', 'Aswan', 'http://evil/x.jpg')]).size).toBe(0)
  })

  it('knows a ticket line by its grid tag or its type', () => {
    expect(isSiteLine({ type: 'other', kind: 'entrance_fees' })).toBe(true)
    expect(isSiteLine({ type: 'entrance_fee', kind: null })).toBe(true)
    expect(isSiteLine({ type: 'guide', kind: 'guide' })).toBe(false)
  })
})
