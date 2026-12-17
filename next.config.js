/** @type {import('next').NextConfig} */

// next.config.js is CommonJS; require is how it loads a module.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildCsp } = require('./lib/security/csp.js')
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { navRedirects } = require('./lib/nav/redirects.js')
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { tokenLinkHeaderRules } = require('./lib/seo/token-links.js')

const csp = buildCsp({
  dev: process.env.NODE_ENV !== 'production',
  growthWidgetUrl: process.env.NEXT_PUBLIC_GROWTH_WIDGET_URL,
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
})

// Security headers applied to every response.
const securityHeaders = [
  // lib/security/csp.js: the safe directives enforced, the full allowlist
  // report-only until a week of reports shows nothing unexpected.
  { key: 'Content-Security-Policy', value: csp.enforced },
  { key: 'Content-Security-Policy-Report-Only', value: csp.reportOnly },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // microphone=(self): the WhatsApp voice note (components/whatsapp/
  // VoiceRecorder) records in the page. `microphone=()` blocked it on every
  // page — the browser refused without even asking (seen live 2026-11-17).
  // Camera and location stay off; nothing in the app uses them.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
]

const nextConfig = {
  // Which commit the page in the browser was built from, so a tab left open
  // during an update can tell it is old (lib/reload-after-update.ts). Same
  // sources as /api/version; empty when the build does not know.
  env: { NEXT_PUBLIC_BUILD_SHA: process.env.GIT_SHA || process.env.RAILWAY_GIT_COMMIT_SHA || '' },
  // The PDFs read their font from assets/fonts at run time (lib/pdf/quote-fonts.ts
  // for the quotes, lib/pdf/jspdf-font-server.ts for the jsPDF documents, and
  // /api/fonts serves it to the browser); file tracing cannot see a path built
  // at run time, so the routes that use it include the folder explicitly.
  outputFileTracingIncludes: {
    '/api/quotes/**': ['./assets/fonts/**/*'],
    '/api/q/**': ['./assets/fonts/**/*'],
    '/api/b2b/**': ['./assets/fonts/**/*'],
    '/api/fonts/**': ['./assets/fonts/**/*'],
    '/api/whatsapp/**': ['./assets/fonts/**/*'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'rzdspjkldhgcqgbrrcws.supabase.co',
        port: '',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  // Every address the navigation restructure moved (lib/nav/redirects.js).
  async redirects() {
    return navRedirects()
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        // Settings answers change the moment someone saves; a browser must
        // never reuse an old copy (AI agents / Seats showed stale lists).
        source: '/api/settings/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
      // Private links: noindex and no-referrer (lib/seo/token-links.js).
      // Last, so their Referrer-Policy replaces the site-wide one.
      ...tokenLinkHeaderRules(),
    ]
  },
}

// `npm run analyze` reads the BUILT output (scripts/analyze-chunks.mjs) rather
// than hooking the bundler. @next/bundle-analyzer lived here and hooked
// config.webpack, which Next 16 never calls because this app builds with
// Turbopack — so it silently produced no report at all. See the script header.
module.exports = nextConfig
