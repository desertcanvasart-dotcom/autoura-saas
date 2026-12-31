import { msg } from '@/lib/i18n/core'
import { billTo } from '@/lib/ai/usage'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { costsDenied, gateRole } from '@/lib/api-role-gate'
import { checkRateLimit } from '@/lib/rate-limit'
import { loadWritingContext, draftTripWriting, type WritingContext } from '@/lib/trip-page/writing-draft'
import {
  approvedBundle, checkDraft, draftFromText, draftToText, tripWriting,
  type TripDraft,
} from '@/lib/trip-page/writing'
import type { NarrativeBundle } from '@/lib/publish/narrative'
import type { CheckResult } from '@/lib/publish/engine/fact-check'

/**
 * The trip page's written story, for the quote's staff page (migration 499,
 * docs/plans/TRIP-PAGE.md §4). The writing belongs to the quote's itinerary.
 *   GET  — the draft as text, its post-check, whether approved text shows,
 *          and which parts the trip has outgrown since approval.
 *   POST { action: 'draft' }   — the engine drafts from the trip's facts.
 *        { action: 'save', overview, days } — a person's edit, post-checked.
 *        { action: 'approve' }  — the draft goes on the customer's page.
 *        { action: 'remove' }   — the page goes back to facts only.
 * Approving is the sender's call (owner answer §7.3): any staff member who
 * can send the quote. A draft that breaks the rule cannot be approved.
 */

type Params = { params: Promise<{ type: string; id: string }> }

const bad = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status })

interface WritingRow {
  draft: TripDraft | null
  draft_check: CheckResult | null
  draft_notes: string[] | null
  drafted_at: string | null
  approved: NarrativeBundle | null
  approved_at: string | null
}

const WRITING_COLUMNS = 'draft, draft_check, draft_notes, drafted_at, approved, approved_at'

/** The quote's itinerary, when the quote is this company's client quote. */
async function itineraryOf(admin: ReturnType<typeof createAdminClient>, tenantId: string, quoteId: string): Promise<string | null> {
  const { data } = await admin.from('b2c_quotes').select('itinerary_id').eq('id', quoteId).eq('tenant_id', tenantId).maybeSingle()
  const v = (data as { itinerary_id?: unknown } | null)?.itinerary_id
  return typeof v === 'string' ? v : null
}

function view(ctx: WritingContext, row: WritingRow | null) {
  const live = tripWriting(row?.approved ?? null, ctx.facts)
  return {
    days: ctx.facts.days.map(d => ({ day: d.day, title: d.title, city: d.city })),
    draft: row?.draft ? draftToText(row.draft, ctx.facts) : null,
    check: row?.draft_check ?? null,
    notes: row?.draft_notes ?? [],
    draftedAt: row?.drafted_at ?? null,
    approvedAt: row?.approved_at ?? null,
    showing: { opening: !!live.opening, days: [...live.days.keys()] },
    stale: live.stale,
  }
}

async function context(type: string, id: string) {
  if (type !== 'b2c') return { error: bad(msg('The trip page is for client quotes only.')) }
  const { user, tenant_id, role } = await requireAuth()
  if (!user || !tenant_id) return { error: bad(msg('Authentication failed'), 401) }
  const hidden = costsDenied(role)
  if (hidden) return { error: hidden }
  const admin = createAdminClient()
  const itineraryId = await itineraryOf(admin, tenant_id, id)
  if (!itineraryId) return { error: bad(msg('This quote has no itinerary to write about.'), 404) }
  const ctx = await loadWritingContext(admin as never, tenant_id, itineraryId)
  if (!ctx) return { error: bad(msg('Itinerary not found'), 404) }
  const { data } = await admin.from('trip_page_writing').select(WRITING_COLUMNS).eq('itinerary_id', itineraryId).eq('tenant_id', tenant_id).maybeSingle()
  return { admin, user, ctx, row: (data ?? null) as WritingRow | null }
}

export async function GET(_request: NextRequest, { params }: Params) {
  const { type, id } = await params
  const c = await context(type, id)
  if ('error' in c) return c.error
  return NextResponse.json({ success: true, writing: view(c.ctx, c.row) })
}

export async function POST(request: NextRequest, { params }: Params) {
  const { type, id } = await params
  const gate = await gateRole('staff')
  if (gate) return gate
  let body: Record<string, unknown>
  try { body = await request.json() } catch { return bad(msg('Invalid request')) }

  const c = await context(type, id)
  if ('error' in c) return c.error
  const { admin, user, ctx } = c
  const now = new Date().toISOString()
  const save = async (patch: Record<string, unknown>) => {
    const { data, error } = await admin.from('trip_page_writing')
      .upsert({ tenant_id: ctx.tenantId, itinerary_id: ctx.itineraryId, ...patch, updated_at: now }, { onConflict: 'itinerary_id' })
      .select(WRITING_COLUMNS).single()
    if (error) throw new Error(error.message)
    return NextResponse.json({ success: true, writing: view(ctx, data as WritingRow) })
  }

  try {
    switch (body.action) {
      case 'draft': {
        if (!checkRateLimit(`trip-writing:${user.id}`, 'ai').success) return bad(msg('Too many drafts — please wait a minute.'), 429)
        if (ctx.facts.days.length === 0) return bad(msg('The itinerary has no days yet.'))
        let r: Awaited<ReturnType<typeof draftTripWriting>>
        try {
          r = await billTo(ctx.tenantId, 'Trip page texts', () => draftTripWriting(ctx))
        } catch (err) {
          console.error('[trip-writing draft]', err)
          return bad(msg('The writing service is not available right now. Please try again later.'), 503)
        }
        if (!r.draft.overview && !r.draft.days) return bad(r.notes[0] ?? 'The draft could not be written. Please try again.', 502)
        const check = checkDraft(r.draft, ctx.facts, { tripName: ctx.tripName, companyName: ctx.companyName })
        return await save({ draft: r.draft, draft_check: check, draft_notes: r.notes, draft_model: r.model, drafted_by: user.id, drafted_at: now })
      }
      case 'save': {
        const overview = typeof body.overview === 'string' ? body.overview.slice(0, 4000) : ''
        const days = Array.isArray(body.days)
          ? body.days.map(d => ({ day: Number((d as { day?: unknown }).day), text: String((d as { text?: unknown }).text ?? '').slice(0, 3000) }))
          : []
        const draft = draftFromText({ overview, days }, ctx.facts.days.map(d => d.day))
        const check = checkDraft(draft, ctx.facts, { tripName: ctx.tripName, companyName: ctx.companyName })
        return await save({ draft, draft_check: check, draft_notes: [], drafted_by: user.id, drafted_at: now })
      }
      case 'approve': {
        const draft = c.row?.draft
        if (!draft || (!draft.overview && !draft.days)) return bad(msg('There is no draft to approve.'))
        // Checked again against today's facts: the trip may have changed since the draft.
        const check = checkDraft(draft, ctx.facts, { tripName: ctx.tripName, companyName: ctx.companyName })
        if (!check.ok) return bad(msg('The draft states a number, price, date or promise. Edit it, then approve.'), 422)
        return await save({ approved: approvedBundle(draft, ctx.facts), approved_by: user.id, approved_at: now, draft_check: check })
      }
      case 'remove':
        return await save({ approved: null, approved_by: null, approved_at: null })
      default:
        return bad(msg('Unknown action'))
    }
  } catch (err) {
    console.error('[trip-writing]', err)
    return bad(msg('Could not save the trip page writing'), 500)
  }
}
