import { createServerClient } from '@supabase/ssr'
import { currentMembership, type MembershipDb } from '@/lib/current-membership'
import { NextResponse, type NextRequest } from 'next/server'
import { isConfirmedSuperAdmin } from '@/lib/super-admin-shared'
import { toPermissionRole } from '@/lib/roles'
import { INACTIVE_MEMBER_STATUSES } from '@/lib/member-status'
import { tripHostRedirect } from '@/lib/customer-page/hosts'
import { mainAddressRedirect } from '@/lib/main-address'
import { createClient } from '@supabase/supabase-js'
import { quoteLinkGone, quotePagePathToken } from '@/lib/trip-page/one-link'

// ============================================
// API ROUTES THAT SELF-AUTHENTICATE
// ============================================
// These don't carry a Supabase session — they verify themselves another way
// (HMAC for webhooks, OAuth state for callbacks, CRON_SECRET for cron jobs,
// or are pre-session steps in an auth flow like signup verification).
// Every other /api/* route MUST go through the session check below.
//
// Exported for app/api/__tests__/route-auth-sweep.test.ts, which (a) runs
// every discovered route through this middleware anonymously and (b) checks
// each allowlisted handler actually self-authenticates. Adding an entry here
// fails that test until its self-auth mechanism is registered there too.
export const SELF_AUTH_API_PREFIXES = [
  // Staff tap-event endpoint: the token in the path IS the auth (drivers
  // have no login). The route 404s invalid/revoked tokens itself.
  '/api/staff/',
  // Supplier reply endpoint (448): same shape — the unrevoked, unexpired
  // reply token in the path IS the auth (suppliers have no login).
  '/api/reply/',
  // Supplier page endpoints (449): same shape — the unrevoked supplier-page
  // token in the path IS the auth; the line must be that supplier's.
  '/api/supplier-page/',
  // A trip cash holder's own link (546): the unrevoked token in the path IS
  // the auth; the route 404s anything else and the holder's lines wait.
  '/api/cash/',
  // Supplier sign-in (450): open by design — a phone + emailed code, or the
  // supplier session cookie checked by hash; suppliers have no app login.
  '/api/supplier-auth/',
  // The signed-in supplier's inbox (450): the supplier session cookie, checked
  // by hash, and only agencies that confirmed the account (approved claims).
  '/api/supplier-account/',
  // Traveller sign-in and opening a trip (520): a code to the traveller's own
  // email or number, then the traveller session cookie checked by hash, for
  // one company only. Travellers have no app login.
  '/api/traveller-auth/',
  '/api/traveller/',
  // Traveller report endpoint on the share page: same shape — the unrevoked
  // share token in the path IS the auth. The route 404s anything else.
  '/api/share/',
  // Quote web page endpoints (498): view, accept, decline, PDF — the live
  // quote_links token in the path IS the auth. The routes 404 anything else.
  '/api/q/',
  // Trip plan page endpoints (528): view, answer, PDF — the live
  // trip_plan_sends token in the path IS the auth. The routes 404 anything else.
  '/api/p/',
  // Trip address check: answers with the host it was reached on, nothing
  // else. Settings opens it on a company's trip address before saving it.
  '/api/q/host-check',
  // Customer portal endpoints (C1a): the portal token in the path IS the
  // auth (isValidPortalToken + unrevoked/unexpired booking_portal_links row;
  // mutating routes additionally demand the verified-gate cookie).
  '/api/portal/',
  '/api/webhooks/',         // HMAC-verified inbound (e.g. concierge brief, departure mirror)
  '/api/integrations/',     // server-to-server feeds; verifies SAWA_SYNC_SECRET inside the handler
  '/api/publish/internal/', // the Publish site renderer → us; verifies PUBLISH_INTERNAL_SECRET inside the handler
  '/api/publish/feed/',     // agencies' developers → us; verifies the site's feed key (hash) inside the handler
  '/api/v1/',               // a company's AI agents: agent bearer token checked by every handler (lib/agents/http.ts, 479)
  '/api/auth/',             // login / signup / OAuth callbacks (no session yet)
  '/api/cron/',             // cron-job-only, verifies CRON_SECRET inside the handler
  '/api/version',           // deploy-verification probe: public by design, sha+uptime only
  '/api/health',            // health probe: public by design, dependency status only
  '/api/billing/webhook',   // Stripe → us; verifies stripe-signature inside the handler
  '/api/whatsapp/webhook',  // Twilio → us; verifies X-Twilio-Signature inside the handler
  '/api/whatsapp/status-callback', // Twilio delivery receipts; same signature check
  // Invite acceptance: the invitee has no session yet (that is the point).
  // Both verify the secret invitation_token inside the handler, which is the
  // credential. Without these the invite flow 401'd and every invitee landed
  // on the dashboard with no tenant membership.
  '/api/invitations/verify',
  '/api/invitations/accept',
  // Public marketing contact form: the sender is a prospect with no session.
  // Self-protects with a per-IP rate limit + honeypot inside the handler.
  '/api/contact',
  // Browsers POST Content-Security-Policy violations here from any page,
  // signed in or not. Rate limited per IP; it only logs.
  '/api/csp-report',
]

/**
 * The ROUTE_PERMISSIONS entry that governs a path: the MOST specific one
 * that matches — '/settings/seasons' before '/settings'. The first match in
 * the list used to win, so every page under /settings was admin-only
 * whatever its own entry said.
 */
export function permissionRouteFor(pathname: string): string | undefined {
  return Object.keys(ROUTE_PERMISSIONS)
    .filter(route => pathname === route || pathname.startsWith(route + '/'))
    .sort((a, b) => b.length - a.length)[0]
}

// Define route permissions - which roles can access which routes
// Exported so lib/__tests__/roles.test.ts can assert the invariant that makes
// toPermissionRole necessary: no entry here is ever 'owner'.
export const ROUTE_PERMISSIONS: Record<string, string[]> = {
  // Admin only
  '/settings': ['admin'],
  // Pages under /settings the sidebar gives to more than admins — each
  // sent its manager or member to "unauthorized", because the /settings
  // rule above caught them first. The longest matching route wins (below).
  '/settings/email-signatures': ['admin', 'manager', 'member'],
  '/settings/seasons': ['admin', 'manager'],
  '/settings/sales': ['admin', 'manager'],
  // Your own profile, password and notifications, and your own Gmail
  // (connected per person): everyone with a login. The Inbox sends members
  // here to connect Gmail; they were turned away. Office addresses and
  // templates on the email page stay admin-only inside the page.
  '/settings/profile': ['admin', 'manager', 'member', 'viewer'],
  '/settings/email': ['admin', 'manager', 'member'],
  // Team Members (managers) links here to manage departments.
  '/settings/departments': ['admin', 'manager'],
  // The Settings area (lib/nav/config.ts SETTINGS_NAV). Anything under
  // /settings without its own entry is admin-only (the rule above).
  '/settings/notifications': ['admin', 'manager', 'member', 'viewer'],
  '/settings/team': ['admin'],
  // Everyone who works sees what the AI agents propose; the API decides who may approve.
  '/settings/approvals': ['admin', 'manager', 'member'],
  // The staff directory (guides, drivers, office staff — not logins).
  '/settings/staff-directory': ['admin', 'manager'],
  // Sourcing (admins change it) and supplier sign-in approvals (admins decide).
  '/settings/supplier-network': ['admin', 'manager'],
  // Everyone uses templates; the API lets only managers change them.
  '/settings/message-templates': ['admin', 'manager', 'member'],
  '/settings/content-library': ['admin', 'manager'],
  '/settings/writing-rules': ['admin', 'manager'],
  '/settings/ai-prompts': ['admin', 'manager'],
  '/settings/copilot-knowledge': ['admin', 'manager'],
  
  // Admin and Manager
  '/profit-loss': ['admin', 'manager'],
  '/supplier-bills': ['admin', 'manager'],
  // Finance pages with no entry were open to any role by URL, viewers too.
  '/commissions': ['admin', 'manager'],
  '/supplier-invoices': ['admin', 'manager'],
  '/rates': ['admin', 'manager'],
  '/pricing-grid': ['admin', 'manager', 'member'],
  '/hotels': ['admin', 'manager'],
  '/restaurants': ['admin', 'manager'],
  // Operate and the supplier directory, as the sidebar shows them: with no
  // entry, any signed-in role (viewers too) opened them by URL — and the
  // Resources page could delete suppliers.
  '/departures': ['admin', 'manager'],
  '/suppliers': ['admin', 'manager'],
  '/resources': ['admin', 'manager'],
  '/airport-staff': ['admin', 'manager'],
  '/guides': ['admin', 'manager'],
  '/transportation': ['admin', 'manager'],
  '/attractions': ['admin', 'manager'],
  
  // Admin, Manager, Agent
  '/clients': ['admin', 'manager', 'member'],
  '/itineraries': ['admin', 'manager', 'member'],
  '/invoices': ['admin', 'manager', 'member'],
  '/payments': ['admin', 'manager', 'member'],
  '/tasks': ['admin', 'manager', 'member'],
  '/inbox': ['admin', 'manager', 'member'],
  // The rest of the Communicate group, and Documents: the sidebar hides them
  // from viewers, but a viewer with the link got in (no entry here = open).
  '/concierge-briefs': ['admin', 'manager', 'member'],
  // Publish: everyone who works reads and drafts; the API lets only managers
  // approve and publish (lib/publish/admin-route.ts).
  '/publish': ['admin', 'manager', 'member'],
  '/copilot': ['admin', 'manager', 'member'],
  // Receipts, invoices and contracts open from Payments and Itineraries.
  '/documents': ['admin', 'manager', 'member'],
  '/whatsapp-parser': ['admin', 'manager', 'member'],
  '/communications': ['admin', 'manager', 'member'],
  '/tours': ['admin', 'manager', 'member'],
  // The Tour Manager edits the catalogue: managers and admins, as the sidebar.
  '/tours/manage': ['admin', 'manager'],
  // Sell: quotes and bookings for the sales team; B2B (quotes, partners, the
  // calculator, transport packages) for managers and admins — as the sidebar
  // shows them. With no entry, a viewer or member with the link got in.
  '/quotes': ['admin', 'manager', 'member'],
  '/quotes/b2b': ['admin', 'manager'],
  '/b2b': ['admin', 'manager'],
  '/bookings': ['admin', 'manager', 'member'],
  '/sales-board': ['admin', 'manager', 'member'],
  '/expenses': ['admin', 'manager', 'member'],
  '/reminders': ['admin', 'manager', 'member'],
  
  // All authenticated users (including viewer)
  '/dashboard': ['admin', 'manager', 'member', 'viewer'],
  // Analytics for everyone; the Finance and Copilot tabs are held to
  // managers by their APIs and hidden from others by the page.
  '/reports': ['admin', 'manager', 'member', 'viewer'],
  '/calendar': ['admin', 'manager', 'member', 'viewer'],
  '/notifications': ['admin', 'manager', 'member', 'viewer'],
}

/**
 * A quote page whose link exists but no longer opens (replaced, expired, or
 * the trip page closed) answers 410 Gone, so search engines drop it quickly
 * (docs/plans/TRIP-PAGE.md §8.3). A page cannot set its own status, so the
 * check is here; the page itself shows the short "has ended" text. Fails
 * open: on any error the page answers as it would anyway.
 */
async function quotePageGone(token: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return false
  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    return !!(await quoteLinkGone(db, token, new Date()))
  } catch {
    return false
  }
}

export async function middleware(request: NextRequest) {
  // A company's trip address (trips.travel2egypt.org) serves its customer
  // pages only; everything else goes, permanently, to the company's site
  // (lib/customer-page/hosts.ts, docs/plans/TRIP-PAGE.md §8).
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  const away = tripHostRedirect(host, request.nextUrl.pathname)
  if (away) return NextResponse.redirect(away, 301)

  // www.getautoura.net → the same page on getautoura.net (lib/main-address.ts).
  const main = mainAddressRedirect({ method: request.method, host, pathname: request.nextUrl.pathname, search: request.nextUrl.search })
  if (main) return NextResponse.redirect(main, 301)

  const quoteToken = request.method === 'GET' || request.method === 'HEAD' ? quotePagePathToken(request.nextUrl.pathname) : null
  if (quoteToken && (await quotePageGone(quoteToken))) {
    return NextResponse.rewrite(request.nextUrl, { status: 410, headers: { 'X-Robots-Tag': 'noindex, nofollow' } })
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: any) {
          request.cookies.set({
            name,
            value,
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value,
            ...options,
          })
        },
        remove(name: string, options: any) {
          request.cookies.set({
            name,
            value: '',
            ...options,
          })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({
            name,
            value: '',
            ...options,
          })
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Public routes that don't require authentication.
  // Keep in sync with app/(public)/* — the route-group folder name does NOT
  // grant public access automatically; the middleware has to know.
  const publicRoutes = [
    '/', '/login', '/signup', '/forgot-password', '/reset-password', '/invite/accept',
    '/about', '/contact', '/demo', '/docs', '/integrations', '/pricing', '/privacy', '/terms',
    // The public site in Spanish and French (lib/site/paths.ts): /es, /es/pricing.
    '/es', '/fr',
    // Meta's data deletion instructions page (App settings › Basic).
    '/data-deletion',
    // The product blog (/blog, /blog/<slug>): published posts only, read
    // server-side; writing is /super-admin/blog, behind login.
    '/blog',
    // Crawler surfaces (Next metadata routes; .txt/.xml are NOT excluded by
    // the matcher the way images are). These redirected to /login, which
    // made organic discovery impossible.
    '/robots.txt', '/sitemap.xml',
    // The site summary for AI assistants (app/llms.txt, lib/seo/llms.ts).
    '/llms.txt', '/llms-full.txt',
    // PWA manifest (app/manifest.ts): a manifest behind a login redirect is
    // no manifest at all — install would silently break for logged-out users.
    '/manifest.webmanifest',
    // Service worker (public/sw.js, push-only). The browser refetches it on
    // its own schedule, sometimes without fresh credentials — a login
    // redirect here would kill push silently on every expired session.
    '/sw.js',
    // Token-gated public itinerary pages. The middleware only opens the path;
    // the page itself 404s any token that does not resolve to an unrevoked
    // share (app/share/[token]/page.tsx, service-role lookup).
    '/share',
    // The quote web page (498) — same model: token-gated, service-role
    // lookup, page 404s any token that does not resolve to a live quote_link
    // (app/q/[token]/page.tsx).
    '/q',
    // The trip plan page (528) — same model: token-gated, service-role
    // lookup, page 404s any token that does not resolve to a live sending
    // (app/p/[token]/page.tsx).
    '/p',
    // Staff tap-link pages — same model: token-gated, service-role lookup,
    // page 404s any token that does not resolve to an active staff_link
    // (app/staff/[token]/page.tsx).
    '/staff',
    // Supplier reply pages (448) — token-gated, service-role lookup, page
    // 404s any token that does not resolve to a live service_booking_link
    // (app/reply/[token]/page.tsx).
    '/reply',
    // A supplier's own page (449) — token-gated, service-role lookup, page
    // 404s any token that does not resolve to an unrevoked supplier_portal_link
    // (app/supplier/[token]/page.tsx).
    '/supplier',
    // Supplier sign-in and their signed-in home (450): the home checks the
    // supplier session cookie itself and redirects to sign-in without one.
    '/supplier-login',
    '/supplier-home',
    // Customer portal pages (C1a) — token-gated, service-role lookup, and a
    // confirmation-gate cookie before any booking data renders
    // (app/portal/[token]/page.tsx).
    '/portal',
    // A traveller's trips with one company (520): signs in by code and checks
    // the traveller session cookie itself (app/my-trips/MyTrips.tsx).
    '/my-trips',
    // "Don't write to me again" from a past-client email (545): a signed
    // link; opening changes nothing, the page's button does
    // (app/stop/[token]/page.tsx).
    '/stop',
    // A trip cash holder's own page (546): the token is the credential
    // (app/cash/[token]/page.tsx).
    '/cash',
  ]
  // Exact match or a true sub-path ('/contact/foo'), never a shared prefix
  // (a protected route must NOT match public '/contact' just because it
  // shares the prefix).
  const isPublicRoute = publicRoutes.some(route =>
    request.nextUrl.pathname === route ||
    (route !== '/' && request.nextUrl.pathname.startsWith(route + '/'))
  )

  const isApiRoute = request.nextUrl.pathname.startsWith('/api')
  const isSelfAuthApi = isApiRoute && SELF_AUTH_API_PREFIXES.some(
    prefix => request.nextUrl.pathname.startsWith(prefix)
  )

  // Centralised /api/* auth gate. Every API route except the self-auth
  // allowlist (HMAC webhooks, OAuth callbacks, cron jobs) MUST have a
  // session — return 401 JSON rather than redirecting, since the caller
  // is an API client, not a browser.
  // Prior to this gate, every /api/* route was reachable without a
  // session and relied on each handler's individual auth check, which
  // is exactly the bug the main app's audit closed.
  if (isApiRoute && !isSelfAuthApi && !user) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401 }
    )
  }

  // If user is not logged in and trying to access a protected page route
  if (!user && !isPublicRoute && !isApiRoute) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // If user is logged in and trying to access login/signup (but not homepage).
  // Platform owners live in /super-admin, not the agency app.
  if (user && (request.nextUrl.pathname === '/login' || request.nextUrl.pathname === '/signup')) {
    const home = isConfirmedSuperAdmin(user) ? '/super-admin' : '/dashboard'
    return NextResponse.redirect(new URL(home, request.url))
  }

  // ============================================
  // ROLE-BASED ACCESS CONTROL
  // ============================================
  
  if (user && !isPublicRoute && !isApiRoute) {
    const pathname = request.nextUrl.pathname

    // Super admin routes: only require authentication (super admin check at page/API level)
    if (pathname.startsWith('/super-admin')) {
      return response
    }

    // Platform owners are verified by the SUPER_ADMIN_EMAILS allowlist, not by
    // tenant membership, so the per-tenant is_active / role gate below does
    // not apply to them — and MUST NOT. A super admin who owns a tenant can
    // carry an ordinary user_profiles row (here: manager, and deactivated by
    // accident today). That deactivated flag bounced them to /login, and the
    // /login guard above bounces an authenticated super admin to /super-admin
    // — so EVERY tenant page redirected to the super-admin dashboard. When a
    // super admin is impersonating a tenant they already get an admin role
    // server-side (lib/supabase-server.ts); this simply stops the tenant gate
    // from overriding their platform access.
    if (isConfirmedSuperAdmin(user)) {
      return response
    }

    // Check if this route has permission restrictions
    const matchedRoute = permissionRouteFor(pathname)

    if (matchedRoute) {
      // is_active still comes from the profile; the ROLE comes from the
      // membership. They used to both come from the profile, which is why a
      // role changed in the Team UI never reached this gate — nothing in the
      // app writes user_profiles.role at all. See lib/roles.ts.
      const [{ data: profile }, { data: membership }] = await Promise.all([
        supabase
          .from('user_profiles')
          .select('is_active')
          .eq('id', user.id)
          .single(),
        // The current company's membership — the database's answer, the one
        // RLS uses (lib/current-membership.ts).
        currentMembership<{ role: string }>(supabase as unknown as MembershipDb, user.id, 'role'),
      ])

      // Deactivation is per company: the Team page switches off this
      // company's membership row, not the account-wide profile flag, so a
      // person deactivated in one company keeps every other one (documents
      // audit, round 12). The lookup above already skips such rows and lands
      // on the user's next active company; only when NO active membership
      // remains and one was deactivated is the user inactive here.
      // user_profiles.is_active stays the platform-level (super-admin) switch.
      let deactivatedHere = false
      if (!membership) {
        const { data: inactive } = await supabase
          .from('tenant_members')
          .select('status')
          .eq('user_id', user.id)
          .in('status', [...INACTIVE_MEMBER_STATUSES])
          .limit(1)
        deactivatedHere = (inactive?.length ?? 0) > 0
      }

      // Check if user is active
      if ((profile && !profile.is_active) || deactivatedHere) {
        // End the session BEFORE redirecting. The comment here used to claim
        // "sign them out" but nothing did — so a still-authenticated
        // deactivated user hit /login, the /login guard bounced them straight
        // back into the app, the is_active check fired again… an infinite
        // redirect loop for an ordinary account (and an inescapable bounce to
        // /super-admin for a platform owner). Clearing the session locally
        // makes /login terminal: it shows the notice instead of bouncing.
        await supabase.auth.signOut({ scope: 'local' })
        const redirect = NextResponse.redirect(new URL('/login?error=account_inactive', request.url))
        // Carry the cleared auth cookies (set on `response` by signOut's cookie
        // handler) onto the redirect, or the browser keeps the stale session.
        response.cookies.getAll().forEach(c => redirect.cookies.set(c.name, c.value, c))
        return redirect
      }

      // toPermissionRole, not the raw value: ROUTE_PERMISSIONS has no 'owner'
      // entry, so passing a membership role straight through would bounce
      // every tenant owner out of their own settings.
      const userRole = toPermissionRole(membership?.role)
      const allowedRoles = ROUTE_PERMISSIONS[matchedRoute]

      // Check if user's role is allowed
      if (!allowedRoles.includes(userRole)) {
        // User doesn't have permission - redirect to dashboard with error
        return NextResponse.redirect(new URL('/dashboard?error=unauthorized', request.url))
      }
    }
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|locales/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|webm)$).*)',
  ],
}