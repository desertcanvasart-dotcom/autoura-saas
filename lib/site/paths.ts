// Which pages of the public website exist in which language, and where.
// English pages keep their addresses; another language lives under its code
// (/es, /es/pricing). Shared by the pages, the sitemap and the page metadata.

export const SITE_LANGUAGES = {
  en: { name: 'English', locale: 'en_US' },
  es: { name: 'Español', locale: 'es_ES' },
} as const

export type SiteLanguage = keyof typeof SITE_LANGUAGES

/** The English addresses of the pages each other language has. Add a page here when its list is written. */
export const SITE_PAGES: Record<Exclude<SiteLanguage, 'en'>, readonly string[]> = {
  es: ['/', '/pricing', '/about', '/contact', '/demo', '/integrations'],
}

/** A page's address in a language; a page that language does not have keeps its English address. */
export function sitePath(path: string, language: SiteLanguage): string {
  if (language === 'en') return path
  const [page, rest = ''] = path.split(/(?=[#?])/, 2)
  if (!SITE_PAGES[language].includes(page)) return path
  return `/${language}${page === '/' ? '' : page}${rest}`
}

/** The language a site address is in ('/es/pricing' → 'es'). */
export function siteLanguageOf(pathname: string): SiteLanguage {
  const first = pathname.split('/')[1]
  return first !== 'en' && first in SITE_LANGUAGES ? (first as SiteLanguage) : 'en'
}

/** hreflang for a page: every language it exists in, and English as the default. */
export function siteAlternates(path: string): Record<string, string> | undefined {
  const others = (Object.keys(SITE_PAGES) as Array<Exclude<SiteLanguage, 'en'>>).filter(l => SITE_PAGES[l].includes(path))
  if (!others.length) return undefined
  return { en: path, ...Object.fromEntries(others.map(l => [l, sitePath(path, l)])), 'x-default': path }
}
