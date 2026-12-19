// ============================================
// Token links: never in a search engine (docs/plans/TRIP-PAGE.md §8)
// ============================================
// Every page and file reached by a private link — the quote, the itinerary,
// the customer portal, staff, supplier and reply links, invites — answers
// with `X-Robots-Tag: noindex` and `Referrer-Policy: no-referrer`.
//
// robots.txt does NOT block these paths (app/robots.ts): a search engine
// that may not fetch a page never sees its noindex, and still lists the bare
// address when a link leaks. Allowed to fetch, it is told not to index.
// no-referrer: map tiles, images and fonts from other services never receive
// the address, which is how private links leak.
//
// CommonJS: next.config.js loads it.

const TOKEN_LINK_PREFIXES = [
  '/q', '/p', '/share', '/portal', '/staff', '/supplier', '/reply', '/invite', '/airport-staff', '/my-trips', '/cash', '/stop',
  '/api/q', '/api/p', '/api/share', '/api/portal', '/api/staff', '/api/reply',
]

const TOKEN_LINK_HEADERS = [
  { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
]

/** next.config.js headers() entries: listed after the site-wide ones, so they win. */
function tokenLinkHeaderRules() {
  return TOKEN_LINK_PREFIXES.flatMap(p => [
    { source: p, headers: TOKEN_LINK_HEADERS },
    { source: `${p}/:path*`, headers: TOKEN_LINK_HEADERS },
  ])
}

module.exports = { TOKEN_LINK_PREFIXES, TOKEN_LINK_HEADERS, tokenLinkHeaderRules }
