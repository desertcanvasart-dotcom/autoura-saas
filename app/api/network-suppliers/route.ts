import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { matchesSearch, toPublicProfile, usesNetwork } from '@/lib/supplier-network'

// ============================================
// Search the shared supplier network (Phase 3)
// ============================================
// GET ?kind=&city=&language=&q= → verified, listed profiles (row security
// lets a signed-in user read nothing else) — never a phone, email or price —
// marked when this agency already has them on its book. Only for agencies
// whose sourcing is network or both.

export async function GET(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { supabase, tenant_id } = auth
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })

  const { data: tenant } = await supabase.from('tenants').select('supplier_sourcing').eq('id', tenant_id).maybeSingle()
  if (!usesNetwork(tenant?.supplier_sourcing as string | null)) {
    return NextResponse.json({ success: false, error: msg('Your agency uses its own suppliers only — an admin can turn the network on in Settings → Company.'), network_off: true }, { status: 403 })
  }

  const sp = request.nextUrl.searchParams
  const q = { kind: sp.get('kind'), city: sp.get('city'), language: sp.get('language'), text: sp.get('q') }
  // Kind, city and language filter in the database (GIN indexes, 458; city
  // and language through lower-cased copies). The free text is checked below.
  let query = supabase.from('supplier_network_profiles')
    .select('account_id, display_name, kinds, cities, languages, about')
    .eq('listed', true).eq('verification_status', 'verified')
  // A word becomes an array literal ({...}): characters that would break one are dropped.
  const word = (v: string | null, lower = true) => {
    const w = (v ?? '').replace(/[,{}"\\]/g, '').trim()
    return lower ? w.toLowerCase() : w
  }
  if (word(q.kind, false)) query = query.contains('kinds', [word(q.kind, false)])
  if (word(q.city)) query = query.contains('search_cities', [word(q.city)])
  if (word(q.language)) query = query.contains('search_languages', [word(q.language)])
  const { data, error } = await query.order('display_name').limit(500)
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  const found = (data ?? []).map(toPublicProfile).filter(p => matchesSearch(p, q))

  // Already on this agency's list: added from the network, or connected by
  // their own sign-in (an approved claim on one of this agency's suppliers).
  const ids = found.map(p => p.account_id)
  const [{ data: copies }, { data: connected }] = ids.length
    ? await Promise.all([
      supabase.from('suppliers').select('id, network_account_id').eq('tenant_id', tenant_id).in('network_account_id', ids),
      supabase.from('supplier_account_links').select('supplier_id, account_id').eq('tenant_id', tenant_id).eq('status', 'approved').in('account_id', ids),
    ])
    : [{ data: [] }, { data: [] }]
  const mineFor = (accountId: string) =>
    (copies ?? []).find(m => m.network_account_id === accountId)?.id
    ?? (connected ?? []).find(l => l.account_id === accountId)?.supplier_id
    ?? null
  return NextResponse.json({ success: true, data: found.map(p => ({ ...p, my_supplier_id: mineFor(p.account_id) })) })
}
