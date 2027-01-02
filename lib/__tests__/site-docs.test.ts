import { createHash } from 'crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { CATEGORIES } from '@/app/(public)/docs/toc'
import { docList } from '@/lib/site/docs'
import { SITE_DOCS, siteAlternates, sitePath, type SiteLanguage } from '@/lib/site/paths'

// The help pages in another language (app/(public)/<language>/docs). Each is
// a translated copy of an English page, so it can fall behind without anyone
// seeing it. Its first line records the English page it was made from; when
// the English page changes, this test says which copy to bring up to date.

const ROOT = join(__dirname, '..', '..')
const english = (href: string) => join(ROOT, 'app/(public)', href, 'page.tsx')
const copy = (language: string, href: string) => join(ROOT, 'app/(public)', language, href, 'page.tsx')
const mark = (file: string) => createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 12)

/** A language joins once its contents page is written. */
const WITH_DOCS = (Object.keys(SITE_DOCS) as Array<Exclude<SiteLanguage, 'en'>>).filter(l => SITE_DOCS[l].length > 0)

describe.each(WITH_DOCS)('the help pages in %s', language => {
  const pages = SITE_DOCS[language].filter(href => href !== '/docs')
  const list = docList(language)!

  it('names every page and group of the contents list, and nothing else', () => {
    const items = CATEGORIES.flatMap(c => c.items)
    expect(items.map(i => i.href).filter(h => !list.items[h])).toEqual([])
    expect(Object.keys(list.items).filter(h => !items.some(i => i.href === h))).toEqual([])
    expect(CATEGORIES.map(c => c.label).filter(l => !list.categories[l])).toEqual([])
    // A shorter sidebar label where the English has one.
    expect(items.filter(i => i.navLabel && !list.items[i.href].navLabel).map(i => i.href)).toEqual([])
  })

  it('lists exactly the pages that have a copy', () => {
    const dir = join(ROOT, 'app/(public)', language, 'docs')
    const onDisk = readdirSync(dir).filter(e => statSync(join(dir, e)).isDirectory()).map(d => `/docs/${d}`).sort()
    expect([...pages].sort()).toEqual(onDisk)
    expect(existsSync(copy(language, '/docs'))).toBe(true)
    for (const href of pages) expect(existsSync(english(href)), `${href} has no English page`).toBe(true)
  })

  it.each(pages)('%s is the copy of the English page as it is now', href => {
    const source = readFileSync(copy(language, href), 'utf8')
    const first = source.split('\n')[0]
    const now = mark(english(href))
    expect(
      first,
      `The English page app/(public)${href}/page.tsx has changed. Bring app/(public)/${language}${href}/page.tsx up to date, then set its first line to end with: ${now}`,
    ).toBe(`// Spanish copy of app/(public)${href}/page.tsx. English as of: ${now}`.replace('Spanish', language === 'es' ? 'Spanish' : language))
    // The copy is its own page: its own tags, its own neighbours, links that stay in the language.
    expect(source).toContain(`docMetadata('${href}', '${language}')`)
    expect(source).toContain(`<DocPager href="${href}" language="${language}" />`)
    expect(source.match(/<(?:Link|a)\b[^>]*href="\/(docs|pricing|contact|about|demo|integrations)\b[^"]*"/g) ?? []).toEqual([])
  })

  it('sends a link to a page with no copy yet to the English page', () => {
    const missing = CATEGORIES.flatMap(c => c.items).map(i => i.href).find(h => h.startsWith('/docs/') && !pages.includes(h))
    if (missing) {
      expect(sitePath(missing, language)).toBe(missing)
      expect(siteAlternates(missing)).toBeUndefined()
    }
    expect(sitePath(pages[0], language)).toBe(`/${language}${pages[0]}`)
    expect(siteAlternates(pages[0])).toEqual({ en: pages[0], [language]: `/${language}${pages[0]}`, 'x-default': pages[0] })
  })
})
