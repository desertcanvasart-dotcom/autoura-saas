// ============================================
// Where a cost sheet goes in the company's Google Drive
// ============================================
//   Autoura - <company> › <year the trip starts> › <client> - <trip>
//
// Folders carry hidden tags (appProperties) so they are found again after
// someone renames or moves them. Every tag names the company: one Google
// account may serve two companies, and their files must never mix. A save
// always adds a new sheet; nothing here replaces or deletes a file.
//
// `DriveFiles` is the small part of the Google client used here, so the tests
// run on a Drive held in memory.

import { Readable } from 'stream'

export const FOLDER_MIME = 'application/vnd.google-apps.folder'
export const SHEET_MIME = 'application/vnd.google-apps.spreadsheet'
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export interface DriveFile {
  id?: string | null
  name?: string | null
  trashed?: boolean | null
  webViewLink?: string | null
  appProperties?: Record<string, string> | null
}

export interface DriveFiles {
  get(p: { fileId: string; fields: string; supportsAllDrives: boolean }): Promise<{ data: DriveFile }>
  list(p: { q: string; fields: string; pageSize: number; orderBy: string; supportsAllDrives: boolean; includeItemsFromAllDrives: boolean }): Promise<{ data: { files?: DriveFile[] } }>
  create(p: {
    requestBody: { name: string; mimeType: string; parents?: string[]; appProperties?: Record<string, string> }
    media?: { mimeType: string; body: Readable }
    fields: string
    supportsAllDrives: boolean
  }): Promise<{ data: DriveFile }>
}

export interface TripSheet {
  tenantId: string
  companyName: string
  clientName: string
  tripName: string
  startDate: string | null
  itineraryId: string | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

/** A name fit for a file or folder: one line, no slashes, not too long. */
export function cleanName(value: string, max = 100): string {
  return value.replace(/[\u0000-\u001f\u007f/\\]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim()
}

/** A value inside a Drive search query's quotes. */
const quoted = (v: string) => `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

export function tripYear(startDate: string | null, now: Date): string {
  return /^(\d{4})-\d{2}-\d{2}/.exec(startDate ?? '')?.[1] ?? String(now.getUTCFullYear())
}

export function tripFolderName(trip: Pick<TripSheet, 'clientName' | 'tripName'>): string {
  const client = cleanName(trip.clientName)
  const name = cleanName(trip.tripName) || 'Trip'
  return client && !name.toLowerCase().includes(client.toLowerCase()) ? `${client} - ${name}` : name
}

/** "Nile trip costs 2026-12-16 14.05 UTC": saves of one day stay apart. */
export function sheetName(tripName: string, now: Date): string {
  const iso = now.toISOString()
  return `${cleanName(tripName) || 'Trip'} costs ${iso.slice(0, 10)} ${iso.slice(11, 16).replace(':', '.')} UTC`
}

const tagQuery = (tags: Record<string, string>) =>
  Object.entries(tags).map(([key, value]) => `appProperties has { key=${quoted(key)} and value=${quoted(value)} }`)

async function findFolder(files: DriveFiles, tags: Record<string, string>, where: string[] = []): Promise<DriveFile[]> {
  const { data } = await files.list({
    q: [`mimeType = ${quoted(FOLDER_MIME)}`, 'trashed = false', ...tagQuery(tags), ...where].join(' and '),
    fields: 'files(id, name, appProperties)',
    pageSize: 20,
    orderBy: 'createdTime',
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  })
  return data.files ?? []
}

async function makeFolder(files: DriveFiles, name: string, tags: Record<string, string>, parent?: string): Promise<string> {
  const { data } = await files.create({
    requestBody: { name, mimeType: FOLDER_MIME, appProperties: tags, ...(parent ? { parents: [parent] } : {}) },
    fields: 'id',
    supportsAllDrives: true,
  })
  if (!data.id) throw new Error('Google Drive made a folder without an id')
  return data.id
}

const notFound = (err: unknown) => {
  const e = err as { code?: number | string; status?: number; response?: { status?: number } } | null
  return [Number(e?.code), e?.status, e?.response?.status].includes(404)
}

/** The company's main folder: the one remembered, unless it was binned or deleted. */
export async function rootFolder(files: DriveFiles, tenantId: string, companyName: string, knownId: string | null): Promise<string> {
  if (knownId) {
    try {
      const { data } = await files.get({ fileId: knownId, fields: 'id, trashed', supportsAllDrives: true })
      if (data.id && !data.trashed) return data.id
    } catch (err) {
      if (!notFound(err)) throw err
    }
  }
  const tags = { autouraTenant: tenantId, autouraKind: 'root' }
  const found = (await findFolder(files, tags))[0]?.id
  return found ?? makeFolder(files, `Autoura - ${cleanName(companyName) || 'Company'}`, tags)
}

async function yearFolder(files: DriveFiles, tenantId: string, root: string, year: string): Promise<string> {
  const tags = { autouraTenant: tenantId, autouraKind: 'year', autouraYear: year }
  const found = (await findFolder(files, tags, [`${quoted(root)} in parents`]))[0]?.id
  return found ?? makeFolder(files, year, tags, root)
}

/**
 * The trip's folder. A saved trip is found by its own id, whatever the folder
 * is called now; an unsaved one by name, among the folders of unsaved trips
 * only, so two clients with the same trip name never share a folder by id.
 */
async function tripFolder(files: DriveFiles, root: string, trip: TripSheet, now: Date): Promise<string> {
  const base = { autouraTenant: trip.tenantId, autouraKind: 'trip' }
  const year = tripYear(trip.startDate, now)
  const name = tripFolderName(trip)
  if (trip.itineraryId) {
    const tags = { ...base, autouraTrip: trip.itineraryId }
    const found = (await findFolder(files, tags))[0]?.id
    if (found) return found
    return makeFolder(files, name, tags, await yearFolder(files, trip.tenantId, root, year))
  }
  const parent = await yearFolder(files, trip.tenantId, root, year)
  const tags = { ...base, autouraTrip: 'unsaved' }
  const found = (await findFolder(files, tags, [`${quoted(parent)} in parents`, `name = ${quoted(name)}`]))[0]?.id
  return found ?? makeFolder(files, name, tags, parent)
}

export interface SavedSheet { url: string; name: string; rootFolderId: string }

/** Put the workbook in the trip's folder as a new Google Sheet. */
export async function saveSheet(
  files: DriveFiles,
  trip: TripSheet,
  workbook: Buffer,
  knownRoot: string | null,
  now: Date = new Date(),
): Promise<SavedSheet> {
  const root = await rootFolder(files, trip.tenantId, trip.companyName, knownRoot)
  const folder = await tripFolder(files, root, trip, now)
  const name = sheetName(trip.tripName, now)
  const { data } = await files.create({
    // Asking for a Google Sheet while sending an .xlsx makes Drive convert it.
    requestBody: { name, mimeType: SHEET_MIME, parents: [folder], appProperties: { autouraTenant: trip.tenantId, autouraKind: 'cost-sheet' } },
    media: { mimeType: XLSX_MIME, body: Readable.from(workbook) },
    fields: 'id, name, webViewLink',
    supportsAllDrives: true,
  })
  if (!data.id) throw new Error('Google Drive did not return the new sheet')
  return { url: data.webViewLink || `https://docs.google.com/spreadsheets/d/${data.id}/edit`, name, rootFolderId: root }
}
