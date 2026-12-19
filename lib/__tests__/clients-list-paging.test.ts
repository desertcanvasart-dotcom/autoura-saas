import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { clampPage, pageCount, pageNumbers, pageOf, readPrefs, DEFAULT_PREFS } from '@/lib/clients/list-paging'

describe('Clients list: pages and views', () => {
  const rows = Array.from({ length: 231 }, (_, i) => i + 1)

  it('shows a page at a time with its figures', () => {
    const p2 = pageOf(rows, 2, 25)
    expect(p2.rows[0]).toBe(26)
    expect(p2.rows).toHaveLength(25)
    expect([p2.first, p2.last, p2.total, p2.pages]).toEqual([26, 50, 231, 10])
    const last = pageOf(rows, 10, 25)
    expect([last.first, last.last, last.rows.length]).toEqual([226, 231, 6])
  })

  it('keeps the page in range when the list shrinks', () => {
    expect(clampPage(12, 231, 25)).toBe(10)
    expect(clampPage(0, 231, 25)).toBe(1)
    expect(pageOf(rows.slice(0, 5), 4, 25).page).toBe(1)
    expect(pageOf([], 3, 25)).toMatchObject({ page: 1, first: 0, last: 0, pages: 1 })
    expect(pageCount(0, 25)).toBe(1)
  })

  it('numbers up to five pages around the current one', () => {
    expect(pageNumbers(1, 3)).toEqual([1, 2, 3])
    expect(pageNumbers(1, 10)).toEqual([1, 2, 3, 4, 5])
    expect(pageNumbers(6, 10)).toEqual([4, 5, 6, 7, 8])
    expect(pageNumbers(10, 10)).toEqual([6, 7, 8, 9, 10])
  })

  it('reads remembered choices, and falls back on anything odd', () => {
    expect(readPrefs(JSON.stringify({ view: 'cards', pageSize: 50 }))).toEqual({ view: 'cards', pageSize: 50 })
    expect(readPrefs(JSON.stringify({ view: 'grid', pageSize: 7 }))).toEqual(DEFAULT_PREFS)
    expect(readPrefs('not json')).toEqual(DEFAULT_PREFS)
    expect(readPrefs(null)).toEqual(DEFAULT_PREFS)
  })

  it('the page shows one page in each view, and starts again at page 1 on a new search', () => {
    const src = readFileSync('app/clients/page.tsx', 'utf8')
    expect(src).toContain('shown.rows.map((client)')
    expect(src).toContain('<ClientCards clients={shown.rows}')
    expect(src).toContain('<ClientCompact clients={shown.rows}')
    expect(src).toMatch(/setPage\(1\)\n\s+fetchClients\(\)/)
  })
})
