// ============================================
// COMPANY IDENTITY ON CUSTOMER-FACING DOCUMENTS
// ============================================
// Every PDF generator hardcoded one operator — "Travel2Egypt", its website,
// email and phone — in headers, footers and signature blocks. In a
// multi-tenant product that meant Afford Egypt's invoices introduced
// themselves as Travel2Egypt: the same identity bug fixed for email senders
// (see app/api/send-email), one artifact further down.
//
// The identity on a document comes from the TENANT, whose fields already
// exist and are edited in Settings → Organization. The rule when a field is
// missing: OMIT the line. A blank footer is unremarkable; another operator's
// name on your invoice is not. There is no non-tenant default identity, and
// there must never be one.

import { contractSettingsFromTenant, contractDepositPercent, paymentTermsText } from '@/lib/contract-payment'

export interface CompanyIdentity {
  /** The footer's labels in a customer document's language; English when absent. */
  footerLabels?: { license: string; tax: string }
  name: string
  email?: string
  phone?: string
  website?: string
  /** Brand color, hex (e.g. '#647C47'). Unset = each document's current
   *  default palette, so an unbranded tenant's PDFs look exactly as before. */
  primaryColor?: string
  /** data: URL for the tenant's logo, fetched by the caller (jsPDF cannot load
   *  a remote URL itself). Absent = text-only header, as before. */
  logoDataUrl?: string
  /** The logo's own URL, for on-screen documents (an <img> loads it directly). */
  logoUrl?: string
  tagline?: string
  // Letterhead footer (migration 394). Each one omitted when blank.
  address?: string
  licenseNumber?: string
  taxNumber?: string
  /** The agency's own line — bank details, a legal note. May span lines. */
  footerText?: string
  /** The payment sentence the agency's documents print, from its deposit and
   *  country (lib/contract-terms paymentTermsText). Absent = no such section. */
  paymentTerms?: string
}

/** The tenant fields documents render. All optional so partial rows degrade. */
export interface TenantIdentityFields {
  company_name?: string | null
  contact_email?: string | null
  company_phone?: string | null
  company_website?: string | null
  primary_color?: string | null
  logo_url?: string | null
  tagline?: string | null
  company_address?: string | null
  license_number?: string | null
  tax_number?: string | null
  document_footer_text?: string | null
  deposit_percent?: number | string | null
  operating_country?: string | null
}

export function identityFromTenant(
  tenant: TenantIdentityFields | null | undefined
): CompanyIdentity {
  return {
    // Empty string, not a placeholder brand: generators skip empty lines.
    name: tenant?.company_name?.trim() || '',
    email: tenant?.contact_email?.trim() || undefined,
    phone: tenant?.company_phone?.trim() || undefined,
    website: tenant?.company_website?.trim() || undefined,
    primaryColor: tenant?.primary_color?.trim() || undefined,
    logoUrl: tenant?.logo_url?.trim() || undefined,
    tagline: tenant?.tagline?.trim() || undefined,
    address: tenant?.company_address?.trim() || undefined,
    licenseNumber: tenant?.license_number?.trim() || undefined,
    taxNumber: tenant?.tax_number?.trim() || undefined,
    footerText: tenant?.document_footer_text?.trim() || undefined,
    // The itinerary PDF said "30% deposit… balance due 14 days before
    // arrival" for every agency, whatever its settings said.
    paymentTerms: tenant ? tenantPaymentTerms(tenant) : undefined,
  }
}

function tenantPaymentTerms(tenant: TenantIdentityFields): string {
  const settings = contractSettingsFromTenant(tenant)
  return paymentTermsText(contractDepositPercent(settings), settings)
}

/**
 * The letterhead footer, as lines, each built from whatever exists — the same
 * lines on screen and in the PDF. Empty lines are dropped, so an agency that
 * filled in nothing gets no footer text at all.
 */
export function letterheadFooterLines(company: CompanyIdentity): string[] {
  const contact = [company.phone, company.email, company.website]
    .filter((p): p is string => !!p)
    .join('  ·  ')
  const legal = [
    company.licenseNumber ? `${company.footerLabels?.license ?? 'License No.'} ${company.licenseNumber}` : '',
    company.taxNumber ? `${company.footerLabels?.tax ?? 'Tax No.'} ${company.taxNumber}` : '',
  ].filter(Boolean).join('  ·  ')
  const address = (company.address ?? '').replace(/\s*\n\s*/g, ', ')
  return [address, contact, legal].filter(l => l.trim().length > 0)
}

/**
 * '#647C47' -> [100, 124, 71]. `fallback` is the document's existing palette,
 * so a missing or malformed color is a VISUAL NO-OP, never black or a crash —
 * a wrong brand color on an invoice is the cosmetic cousin of a wrong company
 * name.
 */
export function brandColorRgb(
  company: Pick<CompanyIdentity, 'primaryColor'> | null | undefined,
  fallback: [number, number, number]
): [number, number, number] {
  const hex = company?.primaryColor?.trim()
  const m = hex?.match(/^#?([0-9a-fA-F]{6})$/)
  if (!m) return fallback
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Mix a color toward white — the light panel tints derived from the brand. */
export function tint(
  [r, g, b]: [number, number, number],
  factor: number
): [number, number, number] {
  const t = Math.min(Math.max(factor, 0), 1)
  return [
    Math.round(r + (255 - r) * t),
    Math.round(g + (255 - g) * t),
    Math.round(b + (255 - b) * t),
  ]
}

/**
 * Fetch a logo into a data: URL for jsPDF. Isomorphic (browser + server) and
 * BEST-EFFORT: any failure returns undefined and the document renders its
 * text-only header — a missing logo must never block an invoice.
 */
export async function fetchLogoDataUrl(
  logoUrl: string | null | undefined
): Promise<string | undefined> {
  if (!logoUrl) return undefined
  // NOTE: SSRF validation lives in the SERVER routes that call this (see
  // lib/ssrf-guard.ts). This module is isomorphic — it also runs in the
  // browser for client-side jsPDF/pdf-lib generation, where a fetch is the
  // user's own and node:dns cannot be bundled — so the guard cannot live here.
  try {
    // Best-effort, so bounded: 10s, and no redirects — the server routes
    // vet the URL (lib/ssrf-guard.ts), and a redirect would take the fetch
    // somewhere that was never vetted.
    const res = await fetch(logoUrl, { redirect: 'error', signal: AbortSignal.timeout(10_000) })
    if (!res.ok) return undefined
    const type = res.headers.get('content-type') || 'image/png'
    if (!/^image\/(png|jpe?g)/.test(type)) return undefined // jsPDF supports PNG/JPEG
    const buf = new Uint8Array(await res.arrayBuffer())
    let binary = ''
    for (let i = 0; i < buf.length; i++) binary += String.fromCharCode(buf[i])
    const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(buf).toString('base64')
    return `data:${type};base64,${b64}`
  } catch {
    return undefined
  }
}

/**
 * Fetch a logo as raw bytes for pdf-lib (embedPng/embedJpg take bytes, not
 * data: URLs). Same contract as fetchLogoDataUrl: isomorphic, PNG/JPEG only,
 * BEST-EFFORT — any failure returns undefined and the document renders its
 * text-only header.
 */
export async function fetchLogoBytes(
  logoUrl: string | null | undefined
): Promise<{ bytes: Uint8Array; format: 'png' | 'jpeg' } | undefined> {
  if (!logoUrl) return undefined
  try {
    // Best-effort, so bounded: 10s, and no redirects — the server routes
    // vet the URL (lib/ssrf-guard.ts), and a redirect would take the fetch
    // somewhere that was never vetted.
    const res = await fetch(logoUrl, { redirect: 'error', signal: AbortSignal.timeout(10_000) })
    if (!res.ok) return undefined
    const m = (res.headers.get('content-type') || '').match(/^image\/(png|jpe?g)/)
    if (!m) return undefined
    return {
      bytes: new Uint8Array(await res.arrayBuffer()),
      format: m[1] === 'png' ? 'png' : 'jpeg',
    }
  } catch {
    return undefined
  }
}

/**
 * The "Name | website | email" footer used across the generators, built from
 * whatever exists. Returns '' when nothing does, and callers skip the line.
 */
export function identityFooterLine(company: CompanyIdentity): string {
  return [company.name, company.website, company.email, company.phone]
    .filter((part): part is string => !!part && part.length > 0)
    .join(' | ')
}
