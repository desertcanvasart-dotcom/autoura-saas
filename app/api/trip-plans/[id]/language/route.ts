// ============================================
// /api/trip-plans/[id]/language — the plan's sentences in the customer's language
// ============================================
// As /api/quotes/b2c/[id]/language, on the same company translations:
//   GET    each sentence the customer reads, with its translation and status
//   POST   { retry? }: draft the ones not translated yet (AI)
//   PATCH  { items: [{ source, text }] }: the sender approves them
// The language is ?language=, else the client's own; nothing is stored on the
// plan: the sender chooses it each time they send.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { billTo } from '@/lib/ai/usage'
import { aiBudgetDenied } from '@/lib/ai-guard'
import { documentLanguage } from '@/lib/customer-language/document-language'
import { LANGUAGE_INFO } from '@/lib/customer-language/languages'
import { allApproved, approveTranslations, draftMissing, translationItems } from '@/lib/customer-language/translations'
import { PLAN_LANGUAGES, planLanguage, type PlanLanguage } from '@/lib/customer-language/trip-plan-words'
import { claudeModelCall } from '@/lib/publish/engine/generate'
import { planOptions, type PlanRow } from '@/lib/trip-plans/core'
import { sourcesOfPlan } from '@/lib/trip-plans/language'
import { hotelLevelLabel } from '@/lib/trip-plans/send-server'
import { PLAN_COLS, bad, gate } from '@/lib/trip-plans/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

type Params = { params: Promise<{ id: string }> }
interface Read { db: Parameters<typeof translationItems>[0]; tenantId: string; userId: string | null; language: PlanLanguage; suggested: PlanLanguage; sources: string[] }

async function read(request: NextRequest, { params }: Params): Promise<{ res: NextResponse } | { r: Read }> {
  const g = await gate(true)
  if (!g.ok) return { res: g.res }
  const { id } = await params
  // The caller's own client: the plan is theirs or it is not there.
  const { data } = await g.supabase.from('trip_plans').select(PLAN_COLS).eq('tenant_id', g.tenantId).eq('id', id).maybeSingle()
  const plan = data as PlanRow | null
  if (!plan) return { res: bad(msg('This plan is not there any more.'), 404) }
  const suggested = planLanguage(await documentLanguage(g.db, g.tenantId, { clientId: plan.client_id }))
  const asked = request.nextUrl.searchParams.get('language')
  const language = asked ? planLanguage(asked) : suggested
  const sources = language === 'en' || !planOptions(plan)[0].days.length ? [] : sourcesOfPlan(plan, await hotelLevelLabel(g.db, g.tenantId, plan.hotel_level))
  return { r: { db: g.db, tenantId: g.tenantId, userId: g.userId, language, suggested, sources } }
}

async function state(r: Read) {
  const items = r.language === 'en' ? [] : await translationItems(r.db, r.tenantId, r.language, r.sources)
  return {
    success: true,
    language: r.language,
    suggested: r.suggested,
    languages: PLAN_LANGUAGES.map(code => ({ code, name: LANGUAGE_INFO[code].name })),
    items,
    ready: r.language === 'en' || allApproved(items),
  }
}

export async function GET(request: NextRequest, ctx: Params) {
  const x = await read(request, ctx)
  if ('res' in x) return x.res
  try {
    return NextResponse.json(await state(x.r))
  } catch (e) {
    console.error('Plan language: read failed:', e instanceof Error ? e.message : e)
    return bad(msg('Could not read the translation'), 500)
  }
}

export async function POST(request: NextRequest, ctx: Params) {
  const x = await read(request, ctx)
  if ('res' in x) return x.res
  const { db, tenantId, userId, language, sources } = x.r
  if (language === 'en') return bad(msg('Choose the customer\'s language first.'))
  const retry = ((await request.json().catch(() => ({}))) as { retry?: unknown })?.retry === true
  try {
    const items = await translationItems(db, tenantId, language, sources)
    if (items.some(i => i.status === 'missing' || (retry && i.status === 'failed_check'))) {
      const over = userId ? await aiBudgetDenied(userId, tenantId) : bad(msg('Authentication failed'), 401)
      if (over) return over
      await billTo(tenantId, 'Customer language', () => draftMissing(db, { tenantId, language, sources, retry }, claudeModelCall))
    }
    return NextResponse.json(await state(x.r))
  } catch (e) {
    console.error('Plan language: translate failed:', e instanceof Error ? e.message : e)
    return bad(msg('The translation could not be made. Try again in a minute.'), 502)
  }
}

export async function PATCH(request: NextRequest, ctx: Params) {
  const x = await read(request, ctx)
  if ('res' in x) return x.res
  const { db, tenantId, userId, language, sources } = x.r
  if (language === 'en') return bad(msg('Choose the customer\'s language first.'))
  if (!userId) return bad(msg('Authentication failed'), 401)
  const body = await request.json().catch(() => null) as { items?: unknown } | null
  const valid = (Array.isArray(body?.items) ? body.items as Array<{ source?: unknown; text?: unknown }> : [])
    .filter((i): i is { source: string; text: string } => typeof i?.source === 'string' && typeof i.text === 'string')
    .slice(0, 1000)
  if (valid.length === 0) return bad(msg('Nothing to approve.'))
  // Only sentences this plan shows; the rest were edited since the list opened.
  const shown = new Set(sources)
  const items = valid.filter(i => shown.has(i.source))
  try {
    const done = await approveTranslations(db, { tenantId, language, userId, items })
    return NextResponse.json({ ...(await state(x.r)), refused: done.refused, outdated: valid.length - items.length })
  } catch (e) {
    console.error('Plan language: approve failed:', e instanceof Error ? e.message : e)
    return bad(msg('Could not approve the translation'), 500)
  }
}
