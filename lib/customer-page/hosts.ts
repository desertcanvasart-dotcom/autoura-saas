// ============================================
// A company's own address for its customer pages ("trips.travel2egypt.org")
// ============================================
// docs/plans/TRIP-PAGE.md §5 and §8. The main app answers on a company's
// trip address (a CNAME to this service). There it serves ONLY customer
// pages — the quote page, the itinerary page, the portal, and what they
// load — and everything else goes, permanently, to the company's own site.
// No login page, no dashboard and no empty home page ever appear under the
// company's name, and no 404 is left to be found.
//
// Convention: a trip address is `trips.<the company's site>`. That is how
// the middleware, which has no database, knows where to send the rest:
// trips.travel2egypt.org → https://travel2egypt.org/.
//
// The company's address is stored in tenants.customer_page.pageHost. An
// admin sets it in Settings → Customer pages once the domain is connected
// (DNS record + Railway domain); saving checks it reaches this app
// (lib/customer-page/address-check.ts). Links sent to its customers use it.
//
// Pure and edge-safe: the middleware, the pages and the tests share it.

const TRIP_HOST = /^trips\.((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24})$/

/** The host without port, lowercased. */
export function bareHost(host: string | null | undefined): string {
  return (host ?? '').trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '')
}

/** A valid trip address ("trips.example.com"), or null. */
export function tripHost(host: string | null | undefined): string | null {
  const h = bareHost(host)
  return TRIP_HOST.test(h) ? h : null
}

/** The company's own site for a trip address: where everything else goes. */
export function tripHostSite(host: string | null | undefined): string | null {
  const m = TRIP_HOST.exec(bareHost(host))
  return m ? `https://${m[1]}/` : null
}

/** Paths a trip address serves: customer pages, their APIs, and what they load. */
const CUSTOMER_PREFIXES = ['/q/', '/api/q/', '/p/', '/api/p/', '/share/', '/api/share/', '/portal/', '/api/portal/', '/my-trips/', '/api/traveller-auth/', '/api/traveller/', '/_next/']
const CUSTOMER_FILES = ['/my-trips', '/robots.txt', '/favicon.ico', '/favicon.png', '/icon.png', '/apple-icon.png']

export function isCustomerPath(pathname: string): boolean {
  return CUSTOMER_PREFIXES.some(p => pathname.startsWith(p)) || CUSTOMER_FILES.includes(pathname)
}

/** Where a request on a trip address goes instead, or null when it may stay. */
export function tripHostRedirect(host: string | null | undefined, pathname: string): string | null {
  const site = tripHostSite(host)
  if (!site) return null
  return isCustomerPath(pathname) ? null : site
}

/**
 * The base URL for links sent to this company's customers: its trip address
 * when it has one, else the app's own. `stored` is tenants.customer_page.
 */
export function customerLinkBase(stored: unknown, appBase: string): string {
  const raw = stored && typeof stored === 'object' ? (stored as Record<string, unknown>).pageHost : null
  const host = typeof raw === 'string' ? tripHost(raw) : null
  return host ? `https://${host}` : appBase.replace(/\/+$/, '')
}

/**
 * On a trip address, a page belongs only to the company that owns it: a
 * token of another company is "not found" there (its own address, or the
 * app's, still works). Off a trip address everything is allowed.
 */
export function pageAllowedOnHost(host: string | null | undefined, stored: unknown): boolean {
  const here = tripHost(host)
  if (!here) return true
  const raw = stored && typeof stored === 'object' ? (stored as Record<string, unknown>).pageHost : null
  return typeof raw === 'string' && tripHost(raw) === here
}
