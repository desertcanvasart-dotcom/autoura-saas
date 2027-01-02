import { readFileSync } from 'fs'
import { join } from 'path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { PRICING_FAQ } from '@/lib/marketing/pricing-faq'
import { TECH_PROVIDER, TECH_PROVIDER_MEANS } from '@/lib/meta-tech-provider'
import { PRICING_TIERS, ROADMAP_CAPABILITIES } from '@/lib/pricing-config'
import { SITE_PAGES, siteAlternates, siteLanguageOf, siteOtherLanguages, sitePath } from '@/lib/site/paths'

// The public website in another language (lib/site). Each page has its own
// list, and `common` holds what the pages share (menu, footer). A sentence
// the page shows must be in its list, and a list holds nothing unused.

const ROOT = join(__dirname, '..', '..')

/** Each translated page: its English address, its file, and the words that reach w() through a variable. */
const PAGES: Record<string, { file: string; list: string; also?: string[] }> = {
  '/': { file: 'app/page.tsx', list: 'home', also: [TECH_PROVIDER, TECH_PROVIDER_MEANS] },
  '/pricing': {
    file: 'app/(public)/pricing/page.tsx',
    list: 'pricing',
    also: [
      ...Object.values(PRICING_TIERS).map(t => t.description),
      ...PRICING_FAQ.flatMap(f => [f.q, f.a]),
      ...ROADMAP_CAPABILITIES,
    ],
  },
  '/about': { file: 'app/(public)/about/page.tsx', list: 'about' },
  '/contact': { file: 'app/(public)/contact/page.tsx', list: 'contact' },
  '/demo': { file: 'app/(public)/demo/page.tsx', list: 'demo' },
  '/integrations': { file: 'app/(public)/integrations/page.tsx', list: 'integrations', also: [TECH_PROVIDER, TECH_PROVIDER_MEANS] },
}

/** Every sentence a file hands to w() or marks with s(). */
function phrases(file: string): Set<string> {
  const source = ts.createSourceFile(file, readFileSync(join(ROOT, file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const found = new Set<string>()
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && ['w', 's'].includes(node.expression.text)) {
      const first = node.arguments[0]
      if (first && ts.isStringLiteralLike(first)) found.add(first.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

const list = (language: string, name: string) =>
  JSON.parse(readFileSync(join(ROOT, 'lib/site', language, `${name}.json`), 'utf8')) as Record<string, string>

const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort().join()

describe.each(Object.keys(SITE_PAGES))('the website in %s', language => {
  const common = list(language, 'common')
  const used = new Set<string>()

  // The blog keeps its own words (lib/blog/words.ts, checked in blog-languages.test.ts).
  it.each(SITE_PAGES[language as keyof typeof SITE_PAGES].filter(path => path !== '/blog'))('has every sentence of %s, and nothing more', path => {
    const page = PAGES[path]
    expect(page, `${path} is listed as translated but the test does not know its file`).toBeTruthy()
    const own = list(language, page.list)
    const needed = new Set([...phrases(page.file), ...(page.also ?? [])])
    needed.forEach(p => used.add(p))
    expect([...needed].filter(p => !(p in own) && !(p in common))).toEqual([])
    expect(Object.keys(own).filter(k => !needed.has(k))).toEqual([])
    expect(Object.keys(own).filter(k => k in common)).toEqual([])
    const wrong = Object.entries({ ...common, ...own }).filter(([k, v]) => !v || placeholders(k) !== placeholders(v))
    expect(wrong).toEqual([])
  })

  it('shares nothing that no page uses', () => {
    expect(Object.keys(common).filter(k => !used.has(k))).toEqual([])
  })

  it('has a route for every page', () => {
    for (const path of SITE_PAGES[language as keyof typeof SITE_PAGES]) {
      const route = join('app/(public)', language, path === '/' ? '' : path.slice(1), 'page.tsx')
      expect(() => readFileSync(join(ROOT, route)), route).not.toThrow()
    }
  })
})

describe('website addresses', () => {
  it('puts a translated page under its language and leaves the rest alone', () => {
    expect(sitePath('/', 'es')).toBe('/es')
    expect(sitePath('/pricing', 'es')).toBe('/es/pricing')
    expect(sitePath('/pricing#plans', 'es')).toBe('/es/pricing#plans')
    expect(sitePath('/blog', 'es')).toBe('/es/blog')
    expect(sitePath('/terms', 'es')).toBe('/terms')
    expect(sitePath('/pricing', 'en')).toBe('/pricing')
    expect(sitePath('/blog', 'fr')).toBe('/fr/blog')
  })

  it('reads the language from an address', () => {
    expect(siteLanguageOf('/es')).toBe('es')
    expect(siteLanguageOf('/es/pricing')).toBe('es')
    expect(siteLanguageOf('/pricing')).toBe('en')
    expect(siteLanguageOf('/essentials')).toBe('en')
  })

  it('names every language of a page for search engines', () => {
    expect(siteAlternates('/pricing')).toEqual({ en: '/pricing', es: '/es/pricing', fr: '/fr/pricing', 'x-default': '/pricing' })
    expect(siteAlternates('/terms')).toBeUndefined()
  })

  it('offers a page only in the languages it exists in', () => {
    expect(siteOtherLanguages('/pricing', 'en').map(o => o.href)).toEqual(['/es/pricing', '/fr/pricing'])
    expect(siteOtherLanguages('/pricing', 'fr').map(o => o.href)).toEqual(['/pricing', '/es/pricing'])
    expect(siteOtherLanguages('/blog', 'es').map(o => o.language)).toEqual(['en', 'fr'])
  })

  it('opens every language to visitors who are not signed in', () => {
    const middleware = readFileSync(join(ROOT, 'middleware.ts'), 'utf8')
    for (const language of Object.keys(SITE_PAGES)) expect(middleware).toContain(`'/${language}',`)
  })
})
