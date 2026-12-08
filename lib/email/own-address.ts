// ============================================
// Is this email address the agency's own?
// ============================================
// A client's email must never be the office's. Tersa's itinerary
// (ITN-S-2026-8987) carried the admin's own address: "Price in Grid" from
// the inbox fills the client's email from the message's From, and from a
// message the office sent (a reply, a forward) that is the office. Saved, it
// became the client's — and the client record matched by it.
//
// The office's addresses: the connected mailboxes, the company's contact email
// and Settings → Email → Office addresses (lib/email/office-addresses: also
// the mailbox's own domain, unless a public one), and every team member's and
// the signed-in user's own email. Pure — the loader below gathers them.

import type { SupabaseClient } from '@supabase/supabase-js'
import { bareAddress, isOfficeAddress, officeRule } from './office-addresses'

export interface OwnAddresses {
  mailboxes: readonly string[]
  configured: readonly string[]
  people: readonly string[]
}

export function isOwnAddress(own: OwnAddresses, value: string | null | undefined): boolean {
  const a = bareAddress(value)
  if (!a.includes('@')) return false
  if (own.people.some(p => bareAddress(p) === a)) return true
  return isOfficeAddress(officeRule(own.mailboxes, own.configured), a)
}

/** What a request can see of the office's addresses (RLS scopes each read). */
export async function loadOwnAddresses(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  tenantId: string,
  user: { id?: string | null; email?: string | null } | null | undefined,
  /** A client that sees every mailbox of the company (row security shows a person only their own). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin?: SupabaseClient<any, any, any>,
): Promise<OwnAddresses> {
  const [members, tenant, tokens] = await Promise.all([
    supabase.from('team_members').select('email').eq('tenant_id', tenantId),
    supabase.from('tenants').select('office_email_addresses, contact_email').eq('id', tenantId).maybeSingle(),
    admin ? admin.from('gmail_tokens').select('email').eq('tenant_id', tenantId)
      : user?.id ? supabase.from('gmail_tokens').select('email').eq('user_id', user.id).eq('tenant_id', tenantId) : Promise.resolve({ data: [] as { email: string | null }[] }),
  ])
  const people = [
    ...((members.data ?? []) as { email: string | null }[]).map(m => m.email ?? ''),
    user?.email ?? '',
  ].filter(Boolean)
  const company = tenant.data as { office_email_addresses?: string[] | null; contact_email?: string | null } | null
  return {
    mailboxes: [
      ...((tokens.data ?? []) as { email: string | null }[]).map(t => t.email ?? ''),
      company?.contact_email ?? '',
    ].filter(Boolean),
    configured: company?.office_email_addresses ?? [],
    people,
  }
}

/**
 * The AI's reading of who the client is, without an address that is not
 * theirs: one that is not in the text (made up), or the company's own (the
 * colleague who forwarded the request). Empty is filled in by hand.
 */
export async function clientMetadata(metadata: Record<string, unknown> | null | undefined, text: string, own: () => Promise<OwnAddresses>) {
  const meta = metadata || {}
  const email = typeof meta.clientEmail === 'string' ? meta.clientEmail.trim() : ''
  if (!email) return meta
  const theirs = text.toLowerCase().includes(email.toLowerCase()) && !isOwnAddress(await own(), email)
  return { ...meta, clientEmail: theirs ? email : null }
}
