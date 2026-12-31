import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb, type RequireAuthResult } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { isUuid } from '@/lib/agents/queries'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { groupPairs, suggestedFirst, whySame, type DuplicateClient, type DuplicateGroup, type DuplicatePair } from '@/lib/clients/duplicates'
import { msg } from '@/lib/i18n/core'

// ============================================
// /api/clients/duplicates: clients who look like the same person
// ============================================
// Owners and admins only (owner's decision 1.2, 2026-12-27).
// GET   the likely duplicates, and the merges done so far.
// POST  { keep, remove }  joins two records (merge_clients, migration 555):
//                         everything moves to `keep`. It cannot be undone here.
//       { different: [ids] }  they are different people: not suggested again.

export const dynamic = 'force-dynamic'

const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status })
const GROUPS_SHOWN = 50
const MERGES_SHOWN = 50

type SignedIn = Extract<RequireAuthResult, { error: null }>

async function admin(): Promise<SignedIn | NextResponse> {
  const auth = await requireAuth()
  if (auth.error !== null) return fail(auth.error, auth.status)
  return roleDenied(auth.role, 'admin') ?? auth
}

export async function GET() {
  const auth = await admin()
  if (auth instanceof NextResponse) return auth
  const { supabase: db, tenant_id } = auth
  try {
    const pairs = await fetchAllPages<DuplicatePair, { message: string }>((a, b) =>
      db.rpc('duplicate_clients', { p_tenant_id: tenant_id }).order('client_a').order('client_b').range(a, b) as never)
    if (pairs.error) throw new Error(pairs.error.message)
    const all = groupPairs(pairs.data)
    const groups = all.slice(0, GROUPS_SHOWN)
    const ids = groups.flatMap(g => g.ids)

    const count = async (table: 'bookings' | 'b2c_quotes' | 'unified_conversations') => {
      const { data, error } = await fetchAllPages<{ client_id: string | null }, { message: string }>((a, b) =>
        db.from(table).select('client_id').eq('tenant_id', tenant_id).in('client_id', ids).order('id').range(a, b) as never)
      if (error) throw new Error(error.message)
      const n = new Map<string, number>()
      for (const r of data) if (r.client_id) n.set(r.client_id, (n.get(r.client_id) ?? 0) + 1)
      return n
    }
    const [clients, bookings, quotes, chats, merges] = await Promise.all([
      ids.length ? db.from('clients').select('id, full_name, email, phone, whatsapp, status, created_at').eq('tenant_id', tenant_id).in('id', ids) : { data: [], error: null },
      count('bookings'), count('b2c_quotes'), count('unified_conversations'),
      db.from('client_merges').select('id, kept_client_id, removed_name, removed_email, removed_phone, merged_by, merged_at, kept:clients(full_name)')
        .eq('tenant_id', tenant_id).order('merged_at', { ascending: false }).limit(MERGES_SHOWN),
    ])
    if (clients.error) throw new Error(clients.error.message)
    if (merges.error) throw new Error(merges.error.message)

    const byId = new Map((clients.data ?? []).map(c => [c.id, {
      id: c.id, name: c.full_name || c.email || c.phone || msg('No name'), email: c.email, phone: c.phone, whatsapp: c.whatsapp,
      status: c.status, createdAt: c.created_at,
      bookings: bookings.get(c.id) ?? 0, quotes: quotes.get(c.id) ?? 0, chats: chats.get(c.id) ?? 0,
    } satisfies DuplicateClient]))
    const list: DuplicateGroup[] = groups
      .map(g => ({ why: whySame(g), clients: suggestedFirst(g.ids.flatMap(id => byId.get(id) ?? [])) }))
      .filter(g => g.clients.length > 1)

    const people = [...new Set((merges.data ?? []).flatMap(m => (m.merged_by ? [m.merged_by] : [])))]
    const { data: names } = people.length ? await db.from('user_profiles').select('id, full_name, email').in('id', people) : { data: [] }
    const nameOf = new Map((names ?? []).map(p => [p.id, p.full_name || p.email]))
    return NextResponse.json({
      success: true,
      data: {
        groups: list,
        more: all.length - groups.length,
        merges: (merges.data ?? []).map(m => ({
          id: m.id, clientId: m.kept_client_id, kept: (m.kept as { full_name: string | null } | null)?.full_name ?? msg('Client'),
          removed: m.removed_name || m.removed_email || m.removed_phone || msg('No name'),
          by: (m.merged_by && nameOf.get(m.merged_by)) || msg('A colleague'), at: m.merged_at,
        })),
      },
    })
  } catch (e) {
    console.error('Duplicate clients failed:', e instanceof Error ? e.message : e)
    return fail('Could not look for duplicates', 500)
  }
}

export async function POST(request: NextRequest) {
  const auth = await admin()
  if (auth instanceof NextResponse) return auth
  const body = await request.json().catch(() => null) as { keep?: unknown; remove?: unknown; different?: unknown } | null

  if (Array.isArray(body?.different)) {
    const ids = [...new Set(body.different)].filter(isUuid).sort()
    if (ids.length < 2 || ids.length > 20) return fail(msg('Choose the clients.'))
    const { data: mine, error: readError } = await auth.supabase.from('clients').select('id').eq('tenant_id', auth.tenant_id).in('id', ids)
    if (readError) return fail(msg('Could not save'), 500)
    if (mine?.length !== ids.length) return fail(msg('These clients have changed. Load the page again.'), 409)
    const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map(b => ({ tenant_id: auth.tenant_id, client_a: a, client_b: b, decided_by: auth.user.id })))
    const { error } = await adminDb().from('client_not_duplicates').upsert(pairs, { onConflict: 'client_a,client_b', ignoreDuplicates: true })
    if (error) {
      console.error('Not duplicates failed:', error.message)
      return fail(msg('Could not save'), 500)
    }
    return NextResponse.json({ success: true })
  }

  if (!isUuid(body?.keep) || !isUuid(body?.remove) || body.keep === body.remove) return fail(msg('Choose the record to keep.'))
  const { data, error } = await adminDb().rpc('merge_clients', {
    p_tenant_id: auth.tenant_id, p_keep: body.keep, p_remove: body.remove, p_by: auth.user.id,
  })
  if (error) {
    if (error.message.includes('merge_client_not_found')) return fail(msg('One of these clients is no longer there. Load the page again.'), 409)
    console.error('Client merge failed:', error.message)
    return fail(msg('Could not merge them. Nothing was changed.'), 500)
  }
  return NextResponse.json({ success: true, data: { id: data } })
}
