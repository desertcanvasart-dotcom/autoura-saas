import type { MetadataRoute } from 'next'
import { listPublishedPosts } from '@/lib/blog/posts'
import { SITE_URL } from '@/lib/seo/site'
import { SITE_DOCS, SITE_PAGES, siteAlternates, sitePath, type SiteLanguage } from '@/lib/site/paths'
import { CATEGORIES } from './(public)/docs/toc'

// Marketing pages only — the app and traveller share links are not for
// crawlers. Docs pages come from the docs table of contents (toc.ts), so a
// new page is listed the day it is added; the list here used to be typed by
// hand and had fallen 16 pages behind.

// Rebuilt hourly so a newly published blog post is listed without a deploy.
export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // A page that exists in several languages names them all (hreflang), on
  // every one of its addresses.
  const languagesOf = (path: string) => {
    const all = siteAlternates(path)
    return all ? { alternates: { languages: Object.fromEntries(Object.entries(all).map(([l, p]) => [l, `${SITE_URL}${p === '/' ? '' : p}`])) } } : {}
  }
  const english = ['', '/pricing', '/about', '/demo', '/contact', '/integrations', '/docs', '/blog'].map((p) => ({
    url: `${SITE_URL}${p}`,
    changeFrequency: 'weekly' as const,
    priority: p === '' ? 1 : 0.8,
    ...languagesOf(p || '/'),
  }))
  const translated = (Object.keys(SITE_PAGES) as Array<Exclude<SiteLanguage, 'en'>>).flatMap(language =>
    [...SITE_PAGES[language], ...SITE_DOCS[language]].map(path => ({
      url: `${SITE_URL}${sitePath(path, language)}`,
      changeFrequency: 'weekly' as const,
      priority: path === '/' ? 1 : path.startsWith('/docs/') ? 0.5 : 0.8,
      ...languagesOf(path),
    })))
  const top = [...english, ...translated]
  const legal = ['/privacy', '/terms', '/data-deletion'].map((p) => ({
    url: `${SITE_URL}${p}`,
    changeFrequency: 'yearly' as const,
    priority: 0.3,
  }))
  const docs = CATEGORIES.flatMap(c => c.items)
    .filter(item => item.href.startsWith('/docs/'))
    .map(item => ({
      url: `${SITE_URL}${item.href}`,
      changeFrequency: 'monthly' as const,
      priority: 0.5,
      ...languagesOf(item.href),
    }))
  // Published posts; none (or no database at build time) is just no entries.
  const posts = (await listPublishedPosts({ limit: 500 })).map((p) => ({
    url: `${SITE_URL}/blog/${p.slug}`,
    lastModified: p.updated_at || p.published_at || undefined,
    changeFrequency: 'monthly' as const,
    priority: 0.6,
  }))
  return [...top, ...legal, ...docs, ...posts]
}
