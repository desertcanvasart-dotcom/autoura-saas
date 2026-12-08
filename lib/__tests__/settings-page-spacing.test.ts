import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'fs'
import { join } from 'path'

// The Settings frame draws the title and the menu; each page brings its own
// spacing. Road times shipped without it, its table pressed against the menu.

const root = join(process.cwd(), 'app/settings')
const pages = (readdirSync(root, { recursive: true }) as string[]).filter(f => /(^|[\\/])page\.tsx$/.test(f))

describe('every settings page keeps its distance from the menu', () => {
  it('finds the pages', () => expect(pages.length).toBeGreaterThan(20))
  it.each(pages)('%s', file => {
    const src = readFileSync(join(root, file), 'utf8')
    // The content editor is a full page with its own header and layout.
    if (file.includes('content-library') && file.includes('[id]')) return
    if (/\bredirect\(/.test(src)) return
    expect(src.includes('px-4 sm:px-6 lg:px-8'), 'wrap the page in "px-4 sm:px-6 lg:px-8 py-6 max-w-5xl"').toBe(true)
  })
})
