import { bareHost } from '@/lib/customer-page/hosts'

// ============================================
// One address for the app: getautoura.net, not www.getautoura.net
// ============================================
// Both answered with the whole app. Sign-in cookies belong to one address, so
// a person signed in on one was signed out on the other; and Meta opens the
// Connect WhatsApp window only for the address on its list.
//
// Pages only. An /api call may carry a signature over its address or a body a
// redirect would drop, and the service worker's script must not be redirected.

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://getautoura.net'

/** Where a page asked for on "www." goes instead, or null when it may stay. */
export function mainAddressRedirect(
  request: { method: string; host: string | null | undefined; pathname: string; search: string },
  appUrl: string = APP_URL,
): string | null {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null
  const main = new URL(appUrl)
  if (bareHost(request.host) !== `www.${main.hostname}`) return null
  if (request.pathname.startsWith('/api/') || request.pathname === '/sw.js') return null
  return `${main.origin}${request.pathname}${request.search}`
}
