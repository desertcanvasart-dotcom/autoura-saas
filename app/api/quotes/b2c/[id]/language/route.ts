import { msg } from '@/lib/i18n/core'
import { billTo } from '@/lib/ai/usage'
import { NextRequest, NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { aiBudgetDenied } from '@/lib/ai-guard'
import { CUSTOMER_LANGUAGES, LANGUAGE_INFO, isCustomerLanguage, languageFromPreferred, type TranslatedLanguage } from '@/lib/customer-language/languages'
import { quoteSources } from '@/lib/customer-language/quote-sources'
import { allApproved, approveTranslations, draftMissing, translationItems } from '@/lib/customer-language/translations'
import { claudeModelCall } from '@/lib/publish/engine/generate'

// ============================================
// /api/quotes/b2c/[id]/language — the customer's language on a quote
// ============================================
// docs/plans/CUSTOMER-LANGUAGE.md, stage A.
//   GET    the language, the one the client's saved language suggests, and
//          each sentence the customer reads with its translation and status
//   PUT    { language }: set it (and save it on the client, D3)
//   POST   { retry? }: draft the sentences not translated yet (AI)
//   PATCH  { items: [{ source, text }] }: the sender approves them (D2)
// The caller's own RLS-bound read of the quote is the permission check.

type Params = { params: Promise<{ id: string }> }
const bad = (error: string, status: number) => NextResponse.json({ success: false, error }, { status })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const QUOTE_COLUMNS = '*, clients ( id, full_name, email, phone, nationality, preferred_language ), itineraries ( itinerary_code, trip_name, start_date, end_date, total_days, own_hotels )'

async function readQuote(id: string) {
  const auth = await requireAuth()
  if (auth.error !== null) return { error: bad(auth.error, auth.status) }
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return { error: denied }
  if (!auth.supabase || !auth.tenant_id || !auth.user) return { error: bad(msg('Authentication failed'), 401) }
  if (!UUID.test(id)) return { error: bad(msg('Quote not found'), 404) }
  const { data, error } = await (auth.supabase as unknown as SupabaseClient)
    .from('b2c_quotes').select(QUOTE_COLUMNS).eq('id', id).eq('tenant_id', auth.tenant_id).maybeSingle()
  if (error) return { error: bad(msg('Could not load the quote'), 500) }
  if (!data) return { error: bad(msg('Quote not found'), 404) }
  return { auth: { tenantId: auth.tenant_id, userId: auth.user.id }, quote: data as Record<string, unknown> }
}

/** Every sentence the customer reads on this quote: its PDF and its web page. */
const sourcesOf = (admin: SupabaseClient, tenantId: string, quote: Record<string, unknown>) => quoteSources(admin, tenantId, quote)

async function state(admin: SupabaseClient, tenantId: string, quote: Record<string, unknown>) {
  const language = isCustomerLanguage(quote.customer_language) ? quote.customer_language : 'en'
  const client = quote.clients as { preferred_language?: string | null } | null
  const items = language === 'en' ? [] : await translationItems(admin, tenantId, language, await sourcesOf(admin, tenantId, quote))
  return {
    success: true,
    language,
    suggested: languageFromPreferred(client?.preferred_language),
    languages: CUSTOMER_LANGUAGES.map(code => ({ code, name: LANGUAGE_INFO[code].name })),
    items,
    ready: language === 'en' || allApproved(items),
  }
}

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params
  const r = await readQuote(id)
  if (r.error) return r.error
  try {
    return NextResponse.json(await state(createAdminClient() as unknown as SupabaseClient, r.auth.tenantId, r.quote))
  } catch (e) {
    console.error('Customer language: read failed:', e instanceof Error ? e.message : e)
    return bad(msg('Could not read the translation'), 500)
  }
}

export async function PUT(request: NextRequest, { params }: Params) {
  const { id } = await params
  const r = await readQuote(id)
  if (r.error) return r.error
  const body = await request.json().catch(() => null) as { language?: unknown } | null
  if (!isCustomerLanguage(body?.language)) return bad(msg('Choose one of the languages offered.'), 400)
  const admin = createAdminClient() as unknown as SupabaseClient
  const { error } = await admin.from('b2c_quotes').update({ customer_language: body.language }).eq('id', id).eq('tenant_id', r.auth.tenantId)
  if (error) return bad(msg('Could not save the language'), 500)
  // The client's language too, for their next quote (D3).
  const client = r.quote.clients as { id?: string } | null
  if (client?.id) {
    await admin.from('clients').update({ preferred_language: LANGUAGE_INFO[body.language].name }).eq('id', client.id).eq('tenant_id', r.auth.tenantId)
  }
  return NextResponse.json(await state(admin, r.auth.tenantId, { ...r.quote, customer_language: body.language }))
}

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params
  const r = await readQuote(id)
  if (r.error) return r.error
  const language = r.quote.customer_language
  if (!isCustomerLanguage(language) || language === 'en') return bad(msg('Choose the customer\'s language first.'), 400)
  const body = await request.json().catch(() => ({})) as { retry?: unknown }
  const admin = createAdminClient() as unknown as SupabaseClient
  try {
    const sources = await sourcesOf(admin, r.auth.tenantId, r.quote)
    const items = await translationItems(admin, r.auth.tenantId, language, sources)
    const todo = items.filter(i => i.status === 'missing' || (body.retry === true && i.status === 'failed_check'))
    if (todo.length > 0) {
      const over = await aiBudgetDenied(r.auth.userId, r.auth.tenantId)
      if (over) return over
      await billTo(r.auth.tenantId, 'Customer language', () => draftMissing(admin, { tenantId: r.auth.tenantId, language: language as TranslatedLanguage, sources, retry: body.retry === true }, claudeModelCall))
    }
    return NextResponse.json(await state(admin, r.auth.tenantId, r.quote))
  } catch (e) {
    console.error('Customer language: translate failed:', e instanceof Error ? e.message : e)
    return bad(msg('The translation could not be made. Try again in a minute.'), 502)
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params
  const r = await readQuote(id)
  if (r.error) return r.error
  const language = r.quote.customer_language
  if (!isCustomerLanguage(language) || language === 'en') return bad(msg('Choose the customer\'s language first.'), 400)
  const body = await request.json().catch(() => null) as { items?: unknown } | null
  const given = Array.isArray(body?.items) ? (body!.items as Array<{ source?: unknown; text?: unknown }>) : []
  const admin = createAdminClient() as unknown as SupabaseClient
  // Only sentences this quote shows: nothing else can be approved through it.
  const sources = new Set(await sourcesOf(admin, r.auth.tenantId, r.quote))
  const valid = given
    .filter((i): i is { source: string; text: string } => typeof i?.source === 'string' && typeof i.text === 'string')
    .slice(0, 500)
  if (valid.length === 0) return bad(msg('Nothing to approve.'), 400)
  const items = valid.filter(i => sources.has(i.source.trim()))
  // The quote's text changed while its list was open (a new story): say so,
  // never let "Approve all" look complete.
  const outdated = valid.length - items.length
  try {
    const done = await approveTranslations(admin, { tenantId: r.auth.tenantId, language: language as TranslatedLanguage, userId: r.auth.userId, items })
    return NextResponse.json({ ...(await state(admin, r.auth.tenantId, r.quote)), refused: done.refused, outdated })
  } catch (e) {
    console.error('Customer language: approve failed:', e instanceof Error ? e.message : e)
    return bad(msg('Could not approve the translation'), 500)
  }
}
