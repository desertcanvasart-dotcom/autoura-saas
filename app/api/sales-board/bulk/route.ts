import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { isUuid } from '@/lib/agents/queries'
import { checkBlockNumber } from '@/lib/whatsapp-blocked'
import { salesContext, fail, type SalesContext } from '@/lib/sales/server'
import { contactsOf, isActiveMember, isLostReason, readCases, recentSteps } from '@/lib/sales/read'
import { caseUpdate, parseCaseAction, type CaseAction } from '@/lib/sales/actions'
import { quietSince } from '@/lib/sales/quiet'

const MOST = 500
const CHUNK = 100 // ids travel in the address
/** How long after closing it can be undone as if it never happened. After that: Reopen. */
const UNDO_MS = 10 * 60_000

const chunks = <T,>(list: T[]) => Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK))

// POST /api/sales-board/bulk { ids, action, … }: one or several cards at once.
//   lost { reason, note? } · not_enquiry { kind } · { assigned_to }
//   block: managers; blocks their WhatsApp numbers and closes them as spam
//   undo { unblock? }: takes back the caller's own closing of a moment ago
// `quiet: true` (the Gone quiet list) leaves open what came back to life since
// the page loaded. A request with a booking is never closed here.
// Answers { changed: the ids, left: how many were not, blocked: new blocks }.
export async function POST(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const ids = Array.isArray(body?.ids) ? [...new Set(body.ids as unknown[])] : []
  if (!ids.length || !ids.every(isUuid)) return fail(msg('Choose the requests first.'))
  if (ids.length > MOST) return fail(msg('Too many at once. Choose fewer cards.'))
  const chosen = ids as string[]

  if (body?.action === 'undo') return undo(ctx, chosen, Array.isArray(body.unblock) ? body.unblock.slice(0, MOST) : [])
  if (body?.action === 'block') return block(ctx, chosen)

  const action = parseCaseAction(body)
  if ('error' in action) return fail(action.error)
  if (action.action === 'quoted' || action.action === 'reopen') return fail(msg('Unknown action.'))
  if (action.action === 'lost' && !(await isLostReason(ctx.auth.supabase, ctx.auth.tenant_id, action.reason))) return fail(msg('Choose a reason from your list.'))
  if (action.action === 'assign' && action.assignedTo && !(await isActiveMember(ctx.auth.supabase, ctx.auth.tenant_id, action.assignedTo))) {
    return fail(msg('Choose an active person from your team.'))
  }

  let target = chosen
  if (body?.quiet === true) {
    const { auth, card } = ctx
    const [open, recent] = await Promise.all([
      readCases(auth.supabase, auth.tenant_id, 'open', card.today),
      recentSteps(auth.supabase, auth.tenant_id, card.now).catch((e: Error) => e),
    ])
    if (open.error || recent instanceof Error) {
      console.error('Changing quiet requests failed:', open.error?.message ?? (recent as Error).message)
      return fail(msg('Could not save the change'), 500)
    }
    const wanted = new Set(chosen)
    target = open.data.filter(c => wanted.has(c.id) && quietSince(c, recent, card.now)).map(c => c.id)
  }
  const { changed, error } = await apply(ctx, target, action)
  if (error) return fail(changed.length ? msg('Not all of them were changed. Try the rest again.') : msg('Could not save the change'), 500)
  return NextResponse.json({ success: true, data: { changed, left: chosen.length - changed.length, blocked: [] } })
}

/** Writes the action to the open cases among `ids`; closing skips those with a booking. */
async function apply({ auth, card }: SalesContext, ids: string[], action: CaseAction): Promise<{ changed: string[]; error: boolean }> {
  const changed: string[] = []
  for (const part of chunks(ids)) {
    let update = adminDb().from('sales_cases').update(caseUpdate(action, auth.user.id, card.now))
      .in('id', part).eq('tenant_id', auth.tenant_id).is('closed_as', null)
    if (action.action !== 'assign') update = update.is('booking_id', null)
    const { data, error } = await update.select('id')
    if (error) {
      console.error('Changing several requests failed:', error.message)
      return { changed, error: true }
    }
    changed.push(...(data ?? []).map(r => r.id))
  }
  return { changed, error: false }
}

async function block(ctx: SalesContext, ids: string[]) {
  const { auth } = ctx
  const denied = roleDenied(auth.role, 'manage') // as /api/whatsapp/blocked
  if (denied) return denied

  const cases: Array<{ id: string; client_id: string }> = []
  for (const part of chunks(ids)) {
    const { data, error } = await adminDb().from('sales_cases').select('id, client_id')
      .in('id', part).eq('tenant_id', auth.tenant_id).is('closed_as', null).is('booking_id', null)
    if (error) {
      console.error('Blocking requests failed:', error.message)
      return fail(msg('Could not block them'), 500)
    }
    cases.push(...data)
  }
  const contacts = await contactsOf(auth.supabase, auth.tenant_id, cases.map(c => c.client_id)).catch((e: Error) => e)
  if (contacts instanceof Error) {
    console.error('Blocking requests failed:', contacts.message)
    return fail(msg('Could not block them'), 500)
  }
  const numbered = cases.flatMap(c => { const number = contacts.get(c.client_id)?.blockable; return number ? [{ id: c.id, number }] : [] })
  if (!numbered.length) return fail(msg('None of these has a WhatsApp number to block.'))

  // Already blocked numbers are left as they are, so Undo does not unblock them.
  const { data: made, error } = await adminDb().from('whatsapp_blocked_numbers')
    .upsert([...new Set(numbered.map(n => n.number))].map(number => ({
      tenant_id: auth.tenant_id, phone_number: number, reason: 'Blocked from the sales board', blocked_by: auth.user.id,
    })), { onConflict: 'tenant_id,phone_number', ignoreDuplicates: true })
    .select('phone_number')
  if (error) {
    console.error('Blocking requests failed:', error.message)
    return fail(msg('Could not block them'), 500)
  }
  const { changed, error: closing } = await apply(ctx, numbered.map(n => n.id), { action: 'not_enquiry', kind: 'spam' })
  if (closing) return fail(msg('The numbers are blocked, but not every card was closed. Close the rest as Not an enquiry.'), 500)
  return NextResponse.json({ success: true, data: { changed, left: ids.length - changed.length, blocked: (made ?? []).map(b => b.phone_number) } })
}

/**
 * The caller's own closing of the last minutes, taken back whole: the cards
 * open again and the closing leaves their history, so one that was in Gone
 * quiet is there again. One reopened or closed by somebody since is left.
 */
async function undo({ auth, card }: SalesContext, ids: string[], unblock: unknown[]) {
  const since = new Date(card.now.getTime() - UNDO_MS).toISOString()
  const numbers = unblock.flatMap(n => { const c = checkBlockNumber(n); return c.ok ? [c.number] : [] })
  if (numbers.length) {
    const denied = roleDenied(auth.role, 'manage')
    if (denied) return denied
    const { error } = await adminDb().from('whatsapp_blocked_numbers').delete()
      .eq('tenant_id', auth.tenant_id).eq('blocked_by', auth.user.id).gte('created_at', since).in('phone_number', numbers)
    if (error) {
      console.error('Undo: unblocking failed:', error.message)
      return fail(msg('Could not undo it'), 500)
    }
  }
  const changed: string[] = []
  for (const part of chunks(ids)) {
    const { data, error } = await adminDb().from('sales_cases').update(caseUpdate({ action: 'reopen' }, auth.user.id, card.now))
      .in('id', part).eq('tenant_id', auth.tenant_id).eq('closed_by', auth.user.id).gte('closed_at', since).select('id')
    if (error) {
      console.error('Undo failed:', error.message)
      return fail(msg('Could not undo all of it. Open the cards in Closed and click Reopen.'), 500)
    }
    const back = (data ?? []).map(r => r.id)
    changed.push(...back)
    if (!back.length) continue
    const { error: kept } = await adminDb().from('sales_case_history').delete()
      .in('case_id', back).eq('tenant_id', auth.tenant_id).eq('actor', auth.user.id).gte('created_at', since)
      .in('event', ['lost', 'not_enquiry', 'reopened'])
    if (kept) console.error('Undo: history not cleared:', kept.message)
  }
  if (!changed.length) return fail(msg('Too late to undo. Open the card in Closed and click Reopen.'), 409)
  return NextResponse.json({ success: true, data: { changed, left: ids.length - changed.length, blocked: [] } })
}
