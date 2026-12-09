import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/seo/site'
import { tripHost } from '@/lib/customer-page/hosts'
import { requestHost } from '@/lib/customer-page/host-check'
import { TOKEN_LINK_PREFIXES } from '@/lib/seo/token-links.js'

// Public marketing pages are crawlable; the operator app is not. Without
// this file /robots.txt redirected to /login — organic discovery was
// impossible.
//
// Search engines and AI assistants are named and welcomed explicitly: being
// found and quoted by ChatGPT, Claude, Perplexity and Gemini is as much the
// point as Google. They follow the same rules as everyone — the marketing
// site, docs, blog and /llms.txt open; the app and the API closed.
//
// Token links (quote, itinerary, portal, staff, supplier, reply, invite) are
// NOT listed here: blocked, a search engine never sees their noindex header
// and still lists a leaked address. They answer X-Robots-Tag: noindex
// instead (lib/seo/token-links.js, docs/plans/TRIP-PAGE.md §8).

export const AI_AND_SEARCH_CRAWLERS = [
  'Googlebot', 'Bingbot', 'Applebot', 'DuckDuckBot',
  // OpenAI: search index, user-triggered fetches, training.
  'OAI-SearchBot', 'ChatGPT-User', 'GPTBot',
  // Anthropic: search, user-triggered fetches, training.
  'Claude-SearchBot', 'Claude-User', 'ClaudeBot',
  'PerplexityBot', 'Perplexity-User',
  'Google-Extended', 'Applebot-Extended', 'CCBot',
]

export const PUBLIC_PATHS = [
  '/', '/pricing', '/about', '/demo', '/contact', '/integrations', '/docs', '/blog', '/privacy', '/terms', '/data-deletion',
  '/llms.txt', '/llms-full.txt',
]

export const PRIVATE_PATHS = [
  '/api/',
  '/dashboard', '/settings', '/super-admin', '/onboarding',
]

/** Token-link API paths inside /api/: fetchable, so their noindex is seen. */
export const TOKEN_API_PATHS: string[] = (TOKEN_LINK_PREFIXES as string[]).filter(p => p.startsWith('/api')).map(p => `${p}/`)

export default async function robots(): Promise<MetadataRoute.Robots> {
  // A company's trip address: fetchable, so every page's noindex is seen
  // (docs/plans/TRIP-PAGE.md §8). No sitemap: nothing there is for search.
  if (tripHost(await requestHost())) return { rules: { userAgent: '*', allow: '/' } }
  const rule = { allow: [...PUBLIC_PATHS, ...TOKEN_API_PATHS], disallow: PRIVATE_PATHS }
  return {
    rules: [
      { userAgent: AI_AND_SEARCH_CRAWLERS, ...rule },
      { userAgent: '*', ...rule },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
