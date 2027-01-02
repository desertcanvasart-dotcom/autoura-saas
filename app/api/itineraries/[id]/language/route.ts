// ============================================
// /api/itineraries/[id]/language — the itinerary in the customer's language
// ============================================
// The same company translations as quotes and trip plans:
//   GET    each sentence with its translation and status, and (when all are
//          approved) the wording the PDF is written with
//   PUT    { language }: the client's language
//   POST   { retry? }: draft the sentences not translated yet (AI)
//   PATCH  { items: [{ source, text }] }: staff approve them
// ?breakdown=1: the PDF lists the services, so their names count too.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { billTo } from '@/lib/ai/usage'
import { aiBudgetDenied } from '@/lib/ai-guard'
import { CONTRACT_LANGUAGES, contractLanguage } from '@/lib/customer-language/contract-words'
import { isCustomerLanguage, LANGUAGE_INFO } from '@/lib/customer-language/languages'
import { approveTranslations, draftMissing } from '@/lib/customer-language/translations'
import { itineraryLanguage, type ItineraryLanguage } from '@/lib/itineraries/language'
import { claudeModelCall } from '@/lib/publish/engine/generate'
import { bad, gate } from '@/lib/trip-plans/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

type Params = { params: Promise<{ id: string }> }

async function trip(request: NextRequest, { params }: Params, write: boolean) {
  const g = await gate(write)
  if (!g.ok) return { res: g.res }
  const { id } = await params
  // The caller's own client: the trip is theirs or it is not there.
  const { data } = await g.supabase.from('itineraries').select('id, client_id').eq('tenant_id', g.tenantId).eq('id', id).maybeSingle()
  if (!data) return { res: bad(msg('Itinerary not found'), 404) }
  const read = () => itineraryLanguage(g.db, g.tenantId, id, request.nextUrl.searchParams.get('breakdown') === '1')
  return { g, id, clientId: (data as { client_id: string | null }).client_id, read }
}

const answer = (s: ItineraryLanguage, extra: Record<string, unknown> = {}) => NextResponse.json({
  success: true, language: s.language, suggested: s.language, items: s.items, ready: s.ready, wording: s.wording,
  languages: CONTRACT_LANGUAGES.map(l => ({ code: l.code, name: LANGUAGE_INFO[l.code].name })), ...extra,
}, { headers: { 'Cache-Control': 'no-store' } })

const failed = (what: string, e: unknown, message: string, status = 500) => {
  console.error(`Itinerary language: ${what} failed:`, e instanceof Error ? e.message : e)
  return bad(message, status)
}

export async function GET(request: NextRequest, ctx: Params) {
  const x = await trip(request, ctx, false)
  if (x.res) return x.res
  try { return answer(await x.read()) } catch (e) { return failed('read', e, 'Could not read the translation') }
}

export async function PUT(request: NextRequest, ctx: Params) {
  const x = await trip(request, ctx, true)
  if (x.res) return x.res
  const body = await request.json().catch(() => null) as { language?: unknown } | null
  const chosen = CONTRACT_LANGUAGES.find(l => l.code === body?.language)?.code
  if (!chosen) return bad(msg('Choose one of the languages offered.'))
  const { g, id, clientId } = x
  // The trip's quote has its own language, and its page is the trip's link.
  const { data: quote } = await g.db.from('b2c_quotes').select('customer_language').eq('tenant_id', g.tenantId).eq('itinerary_id', id)
    .order('created_at', { ascending: false }).limit(1).maybeSingle()
  const ofQuote = (quote as { customer_language?: unknown } | null)?.customer_language
  if (isCustomerLanguage(ofQuote) && ofQuote !== 'en' && contractLanguage(ofQuote) !== chosen) {
    return bad(`This trip's quote is in ${LANGUAGE_INFO[ofQuote].name}. Change the language on the quote.`, 409)
  }
  if (!clientId) return bad(msg('Link this trip to a client first: the language is kept on the client.'))
  const { error } = await g.db.from('clients').update({ preferred_language: LANGUAGE_INFO[chosen].name }).eq('id', clientId).eq('tenant_id', g.tenantId)
  if (error) return failed('save', error.message, 'Could not save the language')
  try { return answer(await x.read()) } catch (e) { return failed('read', e, 'Could not read the translation') }
}

export async function POST(request: NextRequest, ctx: Params) {
  const x = await trip(request, ctx, true)
  if (x.res) return x.res
  const { g } = x
  const retry = ((await request.json().catch(() => ({}))) as { retry?: unknown })?.retry === true
  try {
    const now = await x.read()
    const language = now.language
    if (language === 'en') return bad(msg('Choose the customer\'s language first.'))
    if (now.items.some(i => i.status === 'missing' || (retry && i.status === 'failed_check'))) {
      const over = g.userId ? await aiBudgetDenied(g.userId, g.tenantId) : bad(msg('Authentication failed'), 401)
      if (over) return over
      await billTo(g.tenantId, 'Customer language', () => draftMissing(g.db, { tenantId: g.tenantId, language, sources: now.items.map(i => i.source), retry }, claudeModelCall))
    }
    return answer(await x.read())
  } catch (e) {
    return failed('translate', e, 'The translation could not be made. Try again in a minute.', 502)
  }
}

export async function PATCH(request: NextRequest, ctx: Params) {
  const x = await trip(request, ctx, true)
  if (x.res) return x.res
  const { g } = x
  if (!g.userId) return bad(msg('Authentication failed'), 401)
  const body = await request.json().catch(() => null) as { items?: unknown } | null
  const valid = (Array.isArray(body?.items) ? body.items as Array<{ source?: unknown; text?: unknown }> : [])
    .filter((i): i is { source: string; text: string } => typeof i?.source === 'string' && typeof i.text === 'string')
    .slice(0, 1000)
  if (valid.length === 0) return bad(msg('Nothing to approve.'))
  try {
    const now = await x.read()
    if (now.language === 'en') return bad(msg('Choose the customer\'s language first.'))
    // Only sentences this trip shows; the rest were edited since the list opened.
    const shown = new Set(now.items.map(i => i.source))
    const items = valid.filter(i => shown.has(i.source))
    const done = await approveTranslations(g.db, { tenantId: g.tenantId, language: now.language, userId: g.userId, items })
    return answer(await x.read(), { refused: done.refused, outdated: valid.length - items.length })
  } catch (e) {
    return failed('approve', e, 'Could not approve the translation')
  }
}
