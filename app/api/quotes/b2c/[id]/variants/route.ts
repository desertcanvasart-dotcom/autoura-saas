import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { languagesWithRates } from '@/lib/guides/guide-language'
import { loadVocabulary } from '@/lib/vocabulary-server'
import { loadQuoteGroup } from '@/lib/quotes/quote-variants'
import { loadLinks, loadVersionRows, openVersions } from '@/lib/quotes/version-switch'

/**
 * GET /api/quotes/b2c/[id]/variants — the main quote and its other versions,
 * from any one of them. Any member may read it; row security limits it to the
 * company.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, tenant_id } = await requireAuth()
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })
  try {
    const group = await loadQuoteGroup(supabase as never, tenant_id, id)
    if (!group) return NextResponse.json({ success: false, error: msg('Quote not found') }, { status: 404 })
    // The languages to offer: those with a guide price. Extra: without them the
    // rest of the card still works.
    const [items, { data: rates, error: ratesError }, tiers, { data: hotels, error: hotelsError }, { data: ships, error: shipsError }] = await Promise.all([
      loadVocabulary(supabase, 'guide_language').catch(() => []),
      supabase.from('guide_rates').select('id, guide_language, other_languages, city, other_cities, full_day_rate, base_rate_eur').eq('is_active', true),
      loadVocabulary(supabase, 'tier').catch(() => []),
      supabase.from('accommodation_rates').select('tier').eq('is_active', true),
      supabase.from('nile_cruises').select('tier').eq('is_active', true),
    ])
    if (ratesError) console.error('Quote versions, guide languages:', ratesError.message)
    if (hotelsError || shipsError) console.error('Quote versions, hotel levels:', (hotelsError ?? shipsError)!.message)
    // Every level by name, and whether the rates have a hotel or a ship at it.
    const has = (rows: Array<{ tier: string | null }> | null, key: string) => !!rows?.some(r => r.tier === key)
    const levels = tiers.map(t => ({ key: t.key, label: t.label, hotels: has(hotels, t.key), ships: has(ships, t.key) }))
    const languages = languagesWithRates(items.filter(i => i.is_active).map(i => ({ key: i.key, label: i.label })), rates ?? [])
      .filter(l => l.hasRate).map(l => l.label)
    // Which of them the customer can switch between on their page now. Extra too.
    const onPage = group.variants.length === 0 ? [] : await (async () => {
      const rows = await loadVersionRows(supabase as never, tenant_id, id)
      return openVersions(rows, await loadLinks(supabase as never, tenant_id, rows), null, new Date()).map(o => String(o.row.id))
    })().catch(e => { console.error('Quote versions, customer page:', (e as Error).message); return [] as string[] })
    return NextResponse.json({ success: true, group, languages, levels, onPage })
  } catch (error) {
    console.error('Quote versions error:', error)
    return NextResponse.json({ success: false, error: msg('Could not read the versions of this quote') }, { status: 500 })
  }
}
