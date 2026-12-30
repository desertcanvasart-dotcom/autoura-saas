// ============================================
// POST /api/p/[token]/answer — "This works for us" / "I'd like changes"
// ============================================
// { answer: 'agreed' | 'changes', note, name, option }. With 2–3 options,
// "This works for us" says which one (option, 0 = A); the plan keeps it. The token in the path is the
// only credential (middleware public list); anything unknown or closed is a
// 404. The plan shows the answer and the team gets a bell. An answer can be
// changed while the link is live.

import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { loadLiveSend } from '@/lib/trip-plans/send-server'
import { readSnapshot, snapshotOptions, statusAfterAnswer } from '@/lib/trip-plans/send'
import { optionName } from '@/lib/trip-plans/core'
import { planAnswerError } from '@/lib/customer-language/trip-plan-words'
import { notifyTeam } from '@/lib/notifications'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!checkRateLimit(`plan-answer:${getClientIdentifier(request)}`, 'auth').success) {
    return NextResponse.json({ error: 'Too many tries — please wait a few minutes.' }, { status: 429 })
  }
  const body = await request.json().catch(() => null) as { answer?: unknown; note?: unknown; name?: unknown; option?: unknown } | null
  const answer = body?.answer
  if (answer !== 'agreed' && answer !== 'changes') return NextResponse.json({ error: 'Choose an answer.' }, { status: 400 })
  const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 4000) : ''
  const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 200) : ''

  const db = adminDb()
  const now = new Date()
  const send = await loadLiveSend(db, token, now)
  if (!send) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const sent = readSnapshot(send.snapshot)
  const say = (text: string) => planAnswerError(text, sent?.language)
  if (answer === 'changes' && !note) return NextResponse.json({ error: say('Tell us what you would like to change.') }, { status: 400 })
  const options = snapshotOptions(sent ?? { name: '', startDate: null, hotelLevel: null, party: null, firstName: null, days: [] })
  const picked = typeof body?.option === 'number' && Number.isInteger(body.option) ? body.option : null
  if (picked !== null && (picked < 0 || picked >= options.length)) return NextResponse.json({ error: say('Choose one of the options.') }, { status: 400 })
  if (answer === 'agreed' && options.length > 1 && picked === null) return NextResponse.json({ error: say('Choose the option that works for you.') }, { status: 400 })
  const option = options.length > 1 ? picked : null

  const { error } = await db.from('trip_plan_sends').update({
    answer, answer_note: note || null, answer_name: name || null, answer_option: option, answered_at: now.toISOString(),
  }).eq('id', send.id)
  if (error) return NextResponse.json({ error: say('Your answer could not be saved. Please try again.') }, { status: 500 })

  const { data: plan } = await db.from('trip_plans').select('id, status, name, client_name, options').eq('id', send.plan_id).eq('tenant_id', send.tenant_id).maybeSingle()
  if (plan) {
    await db.from('trip_plans').update({
      status: statusAfterAnswer(plan.status, answer), updated_at: now.toISOString(),
      // The plan may have lost that option since it was sent: then no choice is kept.
      ...(answer === 'agreed' && option !== null && option <= (Array.isArray(plan.options) ? plan.options.length : 0) ? { chosen_option: option } : {}),
    }).eq('id', plan.id)
    const who = name || plan.client_name || 'The customer'
    const tripName = ((sent?.language ? plan.name : sent?.name) || sent?.name || plan.name) + (option !== null ? `, ${optionName(options[option], option)}` : '')
    await notifyTeam({
      tenant_id: send.tenant_id,
      dedupe_key: `plan-answer:${send.id}:${answer}:${now.getTime()}`,
      type: 'trip_plan_answer',
      title: answer === 'agreed' ? `${who} agreed to the plan` : `${who} would like changes to the plan`,
      message: answer === 'agreed' ? `"${tripName}" works for them. Price it when ready.${note ? ` They wrote: ${note}` : ''}` : `"${tripName}": ${note}`,
      link: `/trip-plans/${plan.id}`,
    }).catch(err => console.error('plan answer bell:', err))
  }
  return NextResponse.json({ ok: true })
}
