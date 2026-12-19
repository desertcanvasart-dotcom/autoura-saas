// ============================================
// Clients list: pages and views (owner, 2026-12-19)
// ============================================
// The Clients page showed every client in one table. It now shows a page at
// a time (25 by default) in one of three views, like the rate pages do, and
// remembers the view and page size on this browser.

export type ClientView = 'table' | 'cards' | 'compact'
export const CLIENT_VIEWS: ClientView[] = ['table', 'cards', 'compact']
export const PAGE_SIZES = [10, 25, 50, 100] as const
export const DEFAULT_PAGE_SIZE = 25
export const PREFS_KEY = 'autoura.clients.list'

export interface ListPrefs { view: ClientView; pageSize: number }
export const DEFAULT_PREFS: ListPrefs = { view: 'table', pageSize: DEFAULT_PAGE_SIZE }

/** Saved choices as stored; anything unknown falls back to the defaults. */
export function readPrefs(raw: string | null | undefined): ListPrefs {
  try {
    const p = raw ? JSON.parse(raw) as Partial<ListPrefs> : null
    return {
      view: CLIENT_VIEWS.includes(p?.view as ClientView) ? p!.view as ClientView : DEFAULT_PREFS.view,
      pageSize: (PAGE_SIZES as readonly number[]).includes(Number(p?.pageSize)) ? Number(p!.pageSize) : DEFAULT_PREFS.pageSize,
    }
  } catch {
    return DEFAULT_PREFS
  }
}

export const pageCount = (total: number, size: number): number => Math.max(1, Math.ceil(total / size))

/** The page asked for, kept between the first and the last. */
export const clampPage = (page: number, total: number, size: number): number =>
  Math.min(Math.max(1, Math.floor(page) || 1), pageCount(total, size))

/** This page's rows, and "Showing 26–50 of 231" figures. */
export function pageOf<T>(rows: T[], page: number, size: number): { rows: T[]; page: number; first: number; last: number; total: number; pages: number } {
  const p = clampPage(page, rows.length, size)
  const start = (p - 1) * size
  const slice = rows.slice(start, start + size)
  return { rows: slice, page: p, first: slice.length ? start + 1 : 0, last: start + slice.length, total: rows.length, pages: pageCount(rows.length, size) }
}

/** Up to five page numbers around the current one. */
export function pageNumbers(page: number, pages: number): number[] {
  const n = Math.min(5, pages)
  const start = pages <= 5 ? 1 : page <= 3 ? 1 : page >= pages - 2 ? pages - 4 : page - 2
  return Array.from({ length: n }, (_, i) => start + i)
}
