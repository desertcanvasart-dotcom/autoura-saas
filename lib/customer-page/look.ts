// ============================================
// A company's website look, for the pages its customers open
// ============================================
// The quote page (/q/[token]) and the itinerary share page (/share/[token])
// wear the company's own website look — colours, typefaces, logo, the links
// in its header — so a customer moving from the company's site to their quote
// never wonders whose page this is (owner, 2026-12-04).
//
// Where the look comes from, best first, field by field:
//   1. tenants.customer_page — set in Settings → Customer pages;
//   2. the company's Publish site brand (publish_sites.brand), if it has one;
//   3. the company's colour and logo (Settings → Organization);
//   4. a calm default.
// A stored value that fails validation is skipped (that field falls back),
// never an error: a customer's page must always open.
//
// Pure: no database, no React. Read by the server pages and by the settings
// screen, so both agree on what a stored value means.

import { z } from 'zod'
import { MAX_STANDARD_LINES, standardLineSchema } from './standard-lines'

/** The typefaces a page may use. A fixed list: they are loaded at build time
 *  (app/customer-fonts.ts), and an open choice would make every page download
 *  whatever was typed. */
export const CUSTOMER_FONTS = {
  cormorant: 'Cormorant Garamond',
  source_serif: 'Source Serif 4',
  newsreader: 'Newsreader',
  dm_sans: 'DM Sans',
  inter: 'Inter',
  playfair: 'Playfair Display',
  source_sans: 'Source Sans 3',
  dm_serif: 'DM Serif Display',
  poppins: 'Poppins',
  nunito: 'Nunito',
  nunito_sans: 'Nunito Sans',
  outfit: 'Outfit',
  manrope: 'Manrope',
} as const
export type CustomerFontKey = keyof typeof CUSTOMER_FONTS
export const CUSTOMER_FONT_KEYS = Object.keys(CUSTOMER_FONTS) as CustomerFontKey[]

export interface CustomerPalette {
  /** Headings, buttons, links. */
  primary: string
  /** Small labels above headings, highlights. */
  accent: string
  /** Body text. */
  ink: string
  /** Page background. */
  surface: string
  /** A second background for bands of the page. */
  band: string
  /** The dark band (footer, call to action). */
  dark: string
  /** Text on the dark band. */
  onDark: string
}

export interface NavLink { label: string; url: string }

export interface CustomerLook {
  companyName: string
  palette: CustomerPalette
  fonts: { display: CustomerFontKey; body: CustomerFontKey; ui: CustomerFontKey }
  corners: 'square' | 'rounded'
  logoUrl: string | null
  websiteUrl: string | null
  /** Links in the page header, to the company's own site. At most 5. */
  nav: NavLink[]
  /** The picture at the top of a page when the trip has none of its own. */
  heroImageUrl: string | null
  /** A line in the footer (licence, registration). */
  footerNote: string | null
  /** WhatsApp number shown to the customer ("Ask a question"). */
  whatsapp: string | null
  /** Where the company's customers leave a review (Google, TripAdvisor…): the trip page offers it after the trip. */
  reviewUrl: string | null
  email: string | null
  phone: string | null
}

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const httpsUrl = z.string().trim().max(500).url().refine(u => u.startsWith('https://'), 'https only')
const fontKey = z.enum(CUSTOMER_FONT_KEYS as [CustomerFontKey, ...CustomerFontKey[]])
const shortText = (max: number) => z.string().trim().min(1).max(max)

/** What Settings → Customer pages stores in tenants.customer_page. Every
 *  field optional: an unset one falls back (see the header). */
export const storedLookSchema = z.object({
  palette: z.object({
    primary: hex, accent: hex, ink: hex, surface: hex, band: hex, dark: hex, onDark: hex,
  }).partial().optional(),
  fonts: z.object({ display: fontKey, body: fontKey, ui: fontKey }).partial().optional(),
  corners: z.enum(['square', 'rounded']).optional(),
  logoUrl: httpsUrl.optional(),
  websiteUrl: httpsUrl.optional(),
  nav: z.array(z.object({ label: shortText(40), url: httpsUrl })).max(5).optional(),
  heroImageUrl: httpsUrl.optional(),
  footerNote: shortText(300).optional(),
  whatsapp: shortText(40).optional(),
  reviewUrl: httpsUrl.optional(),
  /** My trips: travellers sign in and see their trips (520). Off unless true (docs/plans/TRAVELLER-ACCOUNT.md). */
  travellerAccounts: z.boolean().optional(),
  /** Hotel and cruise categories only until the deposit is paid (docs/plans/HOTEL-CATEGORIES.md). Off unless true. */
  hotelNamesAfterDeposit: z.boolean().optional(),
  /** Lines on every trip's included / not included lists (./standard-lines.ts). */
  alwaysIncluded: z.array(standardLineSchema).max(MAX_STANDARD_LINES).optional(),
  neverIncluded: z.array(standardLineSchema).max(MAX_STANDARD_LINES).optional(),
})
export type StoredLook = z.infer<typeof storedLookSchema>

/** The Publish typeface pairs (lib/publish/brand.ts FONT_PAIRS) as our keys. */
const PUBLISH_FONT_PAIRS: Record<string, { display: CustomerFontKey; body: CustomerFontKey }> = {
  classic: { display: 'cormorant', body: 'inter' },
  editorial: { display: 'playfair', body: 'source_sans' },
  modern: { display: 'dm_serif', body: 'dm_sans' },
  clean: { display: 'poppins', body: 'inter' },
  friendly: { display: 'nunito', body: 'nunito_sans' },
  sleek: { display: 'outfit', body: 'inter' },
  manrope: { display: 'manrope', body: 'inter' },
}

export const DEFAULT_LOOK: Omit<CustomerLook, 'companyName'> = {
  palette: {
    primary: '#1d3b57', accent: '#8a6a3b', ink: '#1a1a1a', surface: '#fbfaf7',
    band: '#f3f0e8', dark: '#16202b', onDark: '#f7f4ee',
  },
  fonts: { display: 'playfair', body: 'source_sans', ui: 'inter' },
  corners: 'rounded',
  logoUrl: null, websiteUrl: null, nav: [], heroImageUrl: null, footerNote: null,
  whatsapp: null, reviewUrl: null, email: null, phone: null,
}

export interface LookSources {
  /** tenants: company_name, logo_url, primary_color, secondary_color, contact_email, company_phone, company_website, customer_page. */
  tenant: Record<string, unknown> | null
  /** publish_sites.brand of the company's site, if it has one. */
  publishBrand?: unknown
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const hexOr = (v: unknown): string | null => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)
const httpsOr = (v: unknown): string | null => (httpsUrl.safeParse(v).success ? (v as string).trim() : null)

/** One field of the stored look, or undefined when it is missing or invalid. */
function field<T>(schema: z.ZodType<T>, v: unknown): T | undefined {
  const r = schema.safeParse(v)
  return r.success ? r.data : undefined
}

/** The look of this company's customer pages. Never throws. */
export function resolveCustomerLook({ tenant, publishBrand }: LookSources): CustomerLook {
  const t = tenant ?? {}
  const raw = (t.customer_page && typeof t.customer_page === 'object' ? t.customer_page : {}) as Record<string, unknown>
  const rawPalette = (raw.palette && typeof raw.palette === 'object' ? raw.palette : {}) as Record<string, unknown>
  const rawFonts = (raw.fonts && typeof raw.fonts === 'object' ? raw.fonts : {}) as Record<string, unknown>

  const pb = (publishBrand && typeof publishBrand === 'object' ? publishBrand : {}) as Record<string, unknown>
  const pbPalette = (pb.palette && typeof pb.palette === 'object' ? pb.palette : {}) as Record<string, unknown>
  const pbFonts = typeof pb.fontPair === 'string' ? PUBLISH_FONT_PAIRS[pb.fontPair] : undefined

  const d = DEFAULT_LOOK.palette
  const pick = (key: keyof CustomerPalette, ...fallbacks: unknown[]): string =>
    field(hex, rawPalette[key]) ?? fallbacks.map(hexOr).find(Boolean) ?? d[key]

  const palette: CustomerPalette = {
    primary: pick('primary', pbPalette.primary, t.primary_color),
    accent: pick('accent', pbPalette.accent, t.secondary_color),
    ink: pick('ink', pbPalette.ink),
    surface: pick('surface', pbPalette.surface),
    band: pick('band'),
    dark: pick('dark'),
    onDark: pick('onDark'),
  }

  const fonts = {
    display: field(fontKey, rawFonts.display) ?? pbFonts?.display ?? DEFAULT_LOOK.fonts.display,
    body: field(fontKey, rawFonts.body) ?? pbFonts?.body ?? DEFAULT_LOOK.fonts.body,
    ui: field(fontKey, rawFonts.ui) ?? pbFonts?.body ?? DEFAULT_LOOK.fonts.ui,
  }

  const nav = field(storedLookSchema.shape.nav.unwrap(), raw.nav) ?? []

  return {
    companyName: str(t.company_name) ?? '',
    palette,
    fonts,
    corners: field(z.enum(['square', 'rounded']), raw.corners) ?? DEFAULT_LOOK.corners,
    logoUrl: field(httpsUrl, raw.logoUrl) ?? httpsOr(t.logo_url),
    websiteUrl: field(httpsUrl, raw.websiteUrl) ?? httpsOr(t.company_website),
    nav,
    heroImageUrl: field(httpsUrl, raw.heroImageUrl) ?? null,
    footerNote: field(shortText(300), raw.footerNote) ?? null,
    whatsapp: field(shortText(40), raw.whatsapp) ?? null,
    reviewUrl: field(httpsUrl, raw.reviewUrl) ?? null,
    email: str(t.contact_email),
    phone: str(t.company_phone),
  }
}

/** CSS custom properties for a page in this look (fonts are added by the
 *  font module, which knows the loaded faces' variables). */
export function lookCssVars(look: CustomerLook): Record<string, string> {
  const p = look.palette
  return {
    '--cp-primary': p.primary,
    '--cp-accent': p.accent,
    '--cp-ink': p.ink,
    '--cp-surface': p.surface,
    '--cp-band': p.band,
    '--cp-dark': p.dark,
    '--cp-on-dark': p.onDark,
    '--cp-radius': look.corners === 'square' ? '0px' : '10px',
  }
}

/** The WhatsApp number as wa.me wants it (digits only), or null. A local
 *  number (trunk 0, "010…") has no country code, so wa.me would open a chat
 *  with nobody: no link rather than a broken one. "00…" is international. */
export function waDigits(phone: string | null | undefined): string | null {
  let digits = (phone ?? '').replace(/[^\d]/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  else if (digits.startsWith('0')) return null
  return digits.length >= 8 && digits.length <= 15 ? digits : null
}
