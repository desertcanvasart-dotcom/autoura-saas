// ============================================
// Docs pages as search engines and AI assistants read them
// ============================================
// Each docs page's title and description come from the same toc.ts entry the
// sidebar and the index render, so the search snippet says what the sidebar
// says. Before this every docs page shared the site's home-page title and
// description — 36 pages that looked identical in results.

import type { Metadata } from 'next'
import { CATEGORIES } from './toc'
import { absoluteUrl, breadcrumbs, buildPageMetadata, ORG_ID, plainDescription, SOFTWARE_ID } from '@/lib/seo/site'
import { docItemIn, docList, docWord } from '@/lib/site/docs'
import { sitePath, type SiteLanguage } from '@/lib/site/paths'

const ITEMS = CATEGORIES.flatMap(c => c.items.map(item => ({ ...item, category: c.label })))

/** A contents entry, in the language of the copy that shows it. */
export function docEntry(href: string, language: SiteLanguage = 'en') {
  const item = ITEMS.find(i => i.href === href)
  if (!item) return null
  const own = docItemIn(item, language)
  return { ...own, category: docList(language)?.categories[item.category] ?? item.category }
}

function docDescription(title: string, description: string, language: SiteLanguage = 'en'): string {
  return plainDescription(docWord('{title} in Autoura: {description}', language, { title, description }))
}

/** `export const metadata = docMetadata('/docs/…')` in each docs page. */
export function docMetadata(href: string, language: SiteLanguage = 'en'): Metadata {
  const entry = docEntry(href, language)
  const site = language === 'en' ? {} : { language }
  if (!entry) return buildPageMetadata({ title: docWord('Docs', language), description: docsIndexDescription(language), path: href, ...site })
  return buildPageMetadata({
    title: `${entry.title} — ${docWord('Docs', language)}`,
    description: docDescription(entry.title, entry.description, language),
    path: href,
    type: 'article',
    ...site,
  })
}

/** The contents page's description, in a language. */
export const docsIndexDescription = (language: SiteLanguage = 'en') =>
  docList(language)?.frame.description ?? DOCS_INDEX_DESCRIPTION

export const DOCS_INDEX_DESCRIPTION =
  'Autoura documentation: step-by-step guides for tour operators — inbox, itineraries, pricing, quotes, bookings, suppliers, rates, invoices and team settings.'

/** TechArticle + BreadcrumbList for a docs page (rendered by DocPager). */
export function docJsonLd(href: string, language: SiteLanguage = 'en') {
  const entry = docEntry(href, language)
  const own = sitePath(href, language)
  const index = sitePath('/docs', language)
  if (!entry) return []
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: entry.title,
      description: docDescription(entry.title, entry.description, language),
      url: absoluteUrl(own),
      mainEntityOfPage: absoluteUrl(own),
      inLanguage: language,
      articleSection: entry.category,
      about: { '@id': SOFTWARE_ID },
      publisher: { '@id': ORG_ID },
      isPartOf: { '@type': 'WebPage', name: docWord('Autoura documentation', language), url: absoluteUrl(index) },
    },
    breadcrumbs([
      { name: docWord('Docs', language), path: index },
      { name: entry.title, path: own },
    ]),
  ]
}
