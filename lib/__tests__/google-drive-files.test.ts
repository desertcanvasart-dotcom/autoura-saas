import { describe, it, expect } from 'vitest'
import { FOLDER_MIME, SHEET_MIME, XLSX_MIME, isUuid, saveSheet, tripFolderName, tripYear, type DriveFile, type DriveFiles, type TripSheet } from '@/lib/google-drive/files'

// A Drive held in memory that understands the queries files.ts writes.
interface Item extends DriveFile { id: string; name: string; mimeType: string; parents: string[]; trashed: boolean; appProperties: Record<string, string>; media?: string }

function fakeDrive() {
  const items: Item[] = []
  const unq = (s: string) => s.replace(/\\(['\\])/g, '$1')
  const Q = "'((?:[^'\\\\]|\\\\.)*)'"
  const files: DriveFiles = {
    async get({ fileId }) {
      const f = items.find(i => i.id === fileId)
      if (!f) throw Object.assign(new Error('File not found'), { code: 404 })
      return { data: f }
    },
    async list({ q }) {
      const tags = [...q.matchAll(new RegExp(`key=${Q} and value=${Q}`, 'g'))].map(m => [unq(m[1]), unq(m[2])])
      const parent = q.match(new RegExp(`${Q} in parents`))
      const name = q.match(new RegExp(`name = ${Q}`))
      const mime = q.match(new RegExp(`mimeType = ${Q}`))
      return { data: { files: items.filter(i => !i.trashed
        && (!mime || i.mimeType === unq(mime[1]))
        && (!parent || i.parents.includes(unq(parent[1])))
        && (!name || i.name === unq(name[1]))
        && tags.every(([k, v]) => i.appProperties[k] === v)) } }
    },
    async create({ requestBody: b, media }) {
      const f: Item = { id: `f${items.length + 1}`, name: b.name, mimeType: b.mimeType, parents: b.parents ?? ['root'], trashed: false, appProperties: b.appProperties ?? {}, media: media?.mimeType }
      f.webViewLink = `https://docs.google.com/spreadsheets/d/${f.id}/edit`
      items.push(f)
      return { data: f }
    },
  }
  const path = (i: Item): string => [...(items.find(p => i.parents.includes(p.id)) ? [path(items.find(p => i.parents.includes(p.id))!)] : []), i.name].join(' > ')
  return { files, items, folders: () => items.filter(i => i.mimeType === FOLDER_MIME), sheets: () => items.filter(i => i.mimeType === SHEET_MIME), path }
}

const NOW = new Date('2026-12-16T14:05:00Z')
const TRIP_ID = '11111111-1111-4111-8111-111111111111'
const trip = (over: Partial<TripSheet> = {}): TripSheet => ({
  tenantId: 'company-a', companyName: 'Demo Travel', clientName: 'Test Client', tripName: 'Cairo and Nile', startDate: '2027-03-15', itineraryId: TRIP_ID, ...over,
})
const book = Buffer.from('PK')

describe('a cost sheet in Google Drive', () => {
  it('goes in company > year > trip, converted to a Google Sheet', async () => {
    const d = fakeDrive()
    const saved = await saveSheet(d.files, trip(), book, null, NOW)
    expect(d.path(d.sheets()[0])).toBe('Autoura - Demo Travel > 2027 > Test Client - Cairo and Nile > Cairo and Nile costs 2026-12-16 14.05 UTC')
    expect(d.sheets()[0].media).toBe(XLSX_MIME)
    expect(saved.url).toContain('docs.google.com')
  })
  it('a second save adds a sheet to the same folder and keeps the first', async () => {
    const d = fakeDrive()
    const first = await saveSheet(d.files, trip(), book, null, NOW)
    await saveSheet(d.files, trip(), book, first.rootFolderId, new Date('2026-12-17T09:00:00Z'))
    expect(d.sheets()).toHaveLength(2)
    expect(d.folders()).toHaveLength(3)
    expect(d.sheets()[0].parents).toEqual(d.sheets()[1].parents)
  })
  it('finds a saved trip after the folder, the client and the date changed', async () => {
    const d = fakeDrive()
    const first = await saveSheet(d.files, trip(), book, null, NOW)
    d.folders().find(f => f.appProperties.autouraKind === 'trip')!.name = 'Renamed by hand'
    await saveSheet(d.files, trip({ clientName: 'Other Name', startDate: '2028-01-02' }), book, first.rootFolderId, NOW)
    expect(d.folders()).toHaveLength(3)
  })
  it('two trips with the same client and name keep their own folders', async () => {
    const d = fakeDrive()
    const first = await saveSheet(d.files, trip(), book, null, NOW)
    await saveSheet(d.files, trip({ itineraryId: '22222222-2222-4222-8222-222222222222' }), book, first.rootFolderId, NOW)
    await saveSheet(d.files, trip({ itineraryId: null }), book, first.rootFolderId, NOW)
    expect(new Set(d.sheets().map(s => s.parents[0])).size).toBe(3)
  })
  it('two companies on one Google account never share a folder', async () => {
    const d = fakeDrive()
    await saveSheet(d.files, trip(), book, null, NOW)
    await saveSheet(d.files, trip({ tenantId: 'company-b', companyName: 'Second Travel' }), book, null, NOW)
    expect(d.folders()).toHaveLength(6)
    expect(d.path(d.sheets()[1])).toContain('Autoura - Second Travel')
  })
  it('makes a new main folder when the old one was binned or deleted', async () => {
    const d = fakeDrive()
    const first = await saveSheet(d.files, trip({ itineraryId: null }), book, null, NOW)
    d.items.forEach(i => { i.trashed = true })
    const second = await saveSheet(d.files, trip({ itineraryId: null }), book, first.rootFolderId, NOW)
    expect(second.rootFolderId).not.toBe(first.rootFolderId)
    const third = await saveSheet(d.files, trip({ itineraryId: null }), book, 'gone', NOW)
    expect(third.rootFolderId).toBe(second.rootFolderId)
  })
  it('any other Google error is passed on, not answered with a new folder', async () => {
    const d = fakeDrive()
    d.files.get = async () => { throw Object.assign(new Error('invalid_grant'), { code: 400 }) }
    await expect(saveSheet(d.files, trip(), book, 'known', NOW)).rejects.toThrow('invalid_grant')
    expect(d.items).toHaveLength(0)
  })
  it('quotes and slashes in a name are safe', async () => {
    const d = fakeDrive()
    const t = trip({ itineraryId: null, clientName: "O'Test \\ Co", tripName: "Nile/Cairo' or name != '" })
    const first = await saveSheet(d.files, t, book, null, NOW)
    await saveSheet(d.files, t, book, first.rootFolderId, NOW)
    expect(d.folders()).toHaveLength(3)
  })
  it('names: no client twice, no date falls back to this year', () => {
    expect(tripFolderName({ clientName: 'Test Client', tripName: 'Test Client honeymoon' })).toBe('Test Client honeymoon')
    expect(tripFolderName({ clientName: '', tripName: '' })).toBe('Trip')
    expect(tripYear(null, NOW)).toBe('2026')
    expect(isUuid("x' or 'a'='a")).toBe(false)
  })
})
