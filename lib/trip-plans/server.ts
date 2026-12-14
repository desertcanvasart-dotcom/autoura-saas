// ============================================
// Trip plans — reading and writing (server)
// ============================================
// Reads go through the caller's own client (RLS: their company only); writes
// through adminDb() with tenant_id from the session, never from the request.

import type { SupabaseClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'

export const PLAN_COLS = 'id, kind, name, status, client_id, client_name, source, start_date, adults, child_ages, hotel_level, days, option_label, options, chosen_option, notes, request_text, from_saved_id, times_used, priced_itinerary_id, priced_at, created_at, updated_at'

export type Gate =
  | { ok: true; supabase: SupabaseClient; db: SupabaseClient; tenantId: string; userId: string | null }
  | { ok: false; res: NextResponse }

/** Signed in, in a company, and (for writes) allowed to change things. */
export async function gate(write: boolean): Promise<Gate> {
  const auth = await requireAuth()
  if (auth.error !== null) return { ok: false, res: NextResponse.json({ success: false, error: auth.error }, { status: auth.status }) }
  if (!auth.supabase || !auth.tenant_id) return { ok: false, res: NextResponse.json({ success: false, error: 'Authentication failed' }, { status: 401 }) }
  if (write) {
    const denied = roleDenied(auth.role, 'staff')
    if (denied) return { ok: false, res: denied }
  }
  return { ok: true, supabase: auth.supabase as unknown as SupabaseClient, db: adminDb(), tenantId: auth.tenant_id, userId: auth.user?.id ?? null }
}

export const bad = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status })

/** The company's client, or null — a client id from the request is checked, never trusted. */
export async function ownClient(db: SupabaseClient, tenantId: string, clientId: string): Promise<{ id: string; full_name: string | null } | null> {
  const { data } = await db.from('clients').select('id, full_name').eq('tenant_id', tenantId).eq('id', clientId).maybeSingle()
  return (data as { id: string; full_name: string | null } | null) ?? null
}
