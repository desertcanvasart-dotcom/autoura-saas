// Which pages of the public website exist in which language, and where.
// English pages keep their addresses; another language lives under its code
// (/es, /es/pricing). Shared by the pages, the sitemap and the page metadata.

export const SITE_LANGUAGES = {
  en: { name: 'English', locale: 'en_US' },
  es: { name: 'Español', locale: 'es_ES' },
  fr: { name: 'Français', locale: 'fr_FR' },
} as const

export type SiteLanguage = keyof typeof SITE_LANGUAGES

/** The English addresses of the pages each other language has. Add a page here when its list is written. */
export const SITE_PAGES: Record<Exclude<SiteLanguage, 'en'>, readonly string[]> = {
  es: ['/', '/pricing', '/about', '/contact', '/demo', '/integrations', '/blog'],
  fr: ['/', '/pricing', '/about', '/contact', '/demo', '/integrations', '/blog'],
}

/**
 * The help pages (/docs/…) that have a copy in each other language, under
 * /es/docs/…. '/docs' is the contents page. A help page is a whole translated
 * file, not a list: add its address here when the copy is written.
 */
export const SITE_DOCS: Record<Exclude<SiteLanguage, 'en'>, readonly string[]> = {
  es: [
    '/docs',
    '/docs/getting-started',
    '/docs/workflows',
    '/docs/dashboard',
    '/docs/analytics-reports',
    '/docs/communication',
    '/docs/chat-to-booking',
    '/docs/concierge-leads',
    '/docs/copilot',
    '/docs/message-templates',
    '/docs/emails',
    '/docs/sales-board',
    '/docs/trip-plans',
    '/docs/itinerary-creation',
    '/docs/itineraries',
    '/docs/b2c-pricing',
    '/docs/b2b-pricing',
    '/docs/b2b-quotes',
    '/docs/b2b-import',
    '/docs/quote-trip-page',
    '/docs/customer-language',
    '/docs/bookings',
    '/docs/extras',
    '/docs/tasks-departures',
    '/docs/trip-check',
    '/docs/followups-reminders',
    '/docs/resources-documents',
    '/docs/on-the-ground',
    '/docs/trip-cash',
    '/docs/supplier-answers',
    '/docs/tour-programs',
    '/docs/importing-tours',
    '/docs/website',
    '/docs/suppliers',
    '/docs/supplier-rates',
    '/docs/tours-rates',
    '/docs/bulk-csv',
    '/docs/clients',
    '/docs/partners',
    '/docs/team-members',
    '/docs/invoices-payments',
    '/docs/supplier-payments',
    '/docs/expenses-commissions',
    '/docs/profit-loss',
    '/docs/team-settings',
    '/docs/vocabulary',
    '/docs/seasonal-premiums',
    '/docs/sales-coupons',
    '/docs/content-library',
    '/docs/activity-summary',
    '/docs/ai-team',
    '/docs/ai-agents',
  ],
  fr: [
    '/docs',
    '/docs/getting-started',
    '/docs/workflows',
    '/docs/dashboard',
    '/docs/analytics-reports',
    '/docs/communication',
    '/docs/chat-to-booking',
    '/docs/concierge-leads',
    '/docs/copilot',
    '/docs/message-templates',
    '/docs/emails',
    '/docs/sales-board',
    '/docs/trip-plans',
    '/docs/itinerary-creation',
    '/docs/itineraries',
    '/docs/b2c-pricing',
    '/docs/b2b-pricing',
    '/docs/b2b-quotes',
    '/docs/b2b-import',
    '/docs/quote-trip-page',
    '/docs/customer-language',
    '/docs/bookings',
    '/docs/extras',
    '/docs/tasks-departures',
    '/docs/trip-check',
    '/docs/followups-reminders',
    '/docs/resources-documents',
    '/docs/on-the-ground',
    '/docs/trip-cash',
    '/docs/supplier-answers',
    '/docs/tour-programs',
    '/docs/importing-tours',
    '/docs/website',
    '/docs/suppliers',
    '/docs/supplier-rates',
    '/docs/tours-rates',
    '/docs/bulk-csv',
    '/docs/clients',
    '/docs/partners',
    '/docs/team-members',
    '/docs/invoices-payments',
    '/docs/supplier-payments',
    '/docs/expenses-commissions',
    '/docs/profit-loss',
    '/docs/team-settings',
    '/docs/vocabulary',
    '/docs/seasonal-premiums',
    '/docs/sales-coupons',
    '/docs/content-library',
    '/docs/activity-summary',
    '/docs/ai-team',
    '/docs/ai-agents',
  ],
}

const has = (language: Exclude<SiteLanguage, 'en'>, page: string) =>
  SITE_PAGES[language].includes(page) || SITE_DOCS[language].includes(page)

/** A page's address in a language; a page that language does not have keeps its English address. */
export function sitePath(path: string, language: SiteLanguage): string {
  if (language === 'en') return path
  const [page, rest = ''] = path.split(/(?=[#?])/, 2)
  if (!has(language, page)) return path
  return `/${language}${page === '/' ? '' : page}${rest}`
}

/** The language a site address is in ('/es/pricing' → 'es'). */
export function siteLanguageOf(pathname: string): SiteLanguage {
  const first = pathname.split('/')[1]
  return first !== 'en' && first in SITE_LANGUAGES ? (first as SiteLanguage) : 'en'
}

/** hreflang for a page: every language it exists in, and English as the default. */
export function siteAlternates(path: string): Record<string, string> | undefined {
  const others = (Object.keys(SITE_PAGES) as Array<Exclude<SiteLanguage, 'en'>>).filter(l => has(l, path))
  if (!others.length) return undefined
  return { en: path, ...Object.fromEntries(others.map(l => [l, sitePath(path, l)])), 'x-default': path }
}

/** The other languages a page exists in, for the language links in its footer. `path` is its English address. */
export const siteOtherLanguages = (path: string, language: SiteLanguage): Array<{ language: SiteLanguage; name: string; href: string }> =>
  (Object.keys(SITE_LANGUAGES) as SiteLanguage[])
    .filter(l => l !== language && (l === 'en' || has(l, path)))
    .map(l => ({ language: l, name: SITE_LANGUAGES[l].name, href: sitePath(path, l) }))

/** The English address of a page given in any language ('/es/docs/clients' → '/docs/clients'). */
export function siteEnglishPath(pathname: string): string {
  const language = siteLanguageOf(pathname)
  if (language === 'en') return pathname
  return pathname.slice(language.length + 1) || '/'
}

/** A page's address in Spanish, for the links inside a Spanish help page. */
export const es = (path: string) => sitePath(path, 'es')

/** The same for a French help page. */
export const fr = (path: string) => sitePath(path, 'fr')
