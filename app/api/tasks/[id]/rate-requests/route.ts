import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { costsDenied, roleDenied } from '@/lib/api-role-gate'
import { loadRateRows, alternativesFor, templateFor, senderFor } from '@/lib/rate-requests/server'
import { recordWhatsAppRequest, sendRateRequest, type SendResult } from '@/lib/rate-requests/send'
import {
  MAX_ALTERNATIVES, buildEmail, buildWhatsApp, cleanDetails, detailsProblem, isServiceKind, kindsForTask, shownStatus, waNumber,
  type RateRequestKind, type RateTarget,
} from '@/lib/rate-requests/core'

// ============================================
// /api/tasks/[id]/rate-requests — Ask for rates (docs/plans/AGENT-RATE-REQUESTS.md, stage A)
// ============================================
// The task's kind of service decides what it asks: Accommodation the hotels
// and cruises, Transportation the transport companies, Guides the guides
// (docs/plans/RATE-REQUESTS-TRANSPORT-GUIDES.md).
// GET  the itinerary's hotel and cruise stays (with each one's supplier and
//      its address on file, and alternatives of the same city and tier), the
//      wording, and the requests already sent from this task.
// POST send: one email per supplier. The stay and recipient are rebuilt
//      here from the records; only the editable details come from the dialog.
//      An item with channel 'whatsapp' (transport and guides) sends nothing:
//      it is recorded, and its text comes back for the person to send.

const MAX_PER_SEND = 30

async function loadTask(supabase: NonNullable<Awaited<ReturnType<typeof requireAuth>>['supabase']>, id: string) {
  const { data } = await supabase.from('tasks').select('id, linked_type, linked_id, service_type').eq('id', id).maybeSingle()
  return data as { id: string; linked_type: string | null; linked_id: string | null; service_type: string | null } | null
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const hidden = costsDenied(auth.role)
  if (hidden) return hidden
  const { supabase, tenant_id, user } = auth
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })
  const { id } = await params

  const task = await loadTask(supabase, id)
  if (!task) return NextResponse.json({ success: false, error: msg('Task not found') }, { status: 404 })
  if (task.linked_type !== 'itinerary' || !task.linked_id) {
    return NextResponse.json({ success: false, error: msg('Only a task made from an itinerary can ask for rates') }, { status: 400 })
  }
  const kinds = kindsForTask(task.service_type)
  if (!kinds.length) return NextResponse.json({ success: false, error: msg('Rates are asked from an Accommodation, Transportation or Guides task') }, { status: 400 })

  const db = adminDb()
  const loaded = await loadRateRows(db, tenant_id, task.linked_id, kinds)
  if (!loaded) return NextResponse.json({ success: false, error: msg('Itinerary not found') }, { status: 404 })

  const [alternatives, templateList, who, requestsRes] = await Promise.all([
    Promise.all(loaded.rows.map(r => alternativesFor(db, tenant_id, r))),
    Promise.all(kinds.map(k => templateFor(db, tenant_id, k))),
    senderFor(db, tenant_id, user ?? null),
    db.from('rate_requests')
      .select('id, row_key, kind, supplier_name, channel, recipient_email, recipient_phone, reference, details, subject, body, status, is_alternative, sent_at, reply_due_at, reminded_at, answered_at, replies, agent_summary, messages, rates_saved_at')
      .eq('tenant_id', tenant_id).eq('itinerary_id', task.linked_id).in('kind', kinds)
      .order('sent_at', { ascending: false }),
  ])
  const { count: waiting } = await db.from('action_intents').select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenant_id).eq('task_id', id).eq('status', 'proposed').like('kind', 'rate.%')
  const now = new Date()
  return NextResponse.json({
    success: true,
    data: {
      itinerary: { id: loaded.trip.id, code: loaded.trip.itinerary_code, start_date: loaded.trip.start_date },
      rows: loaded.rows.map((r, i) => ({ ...r, alternatives: alternatives[i] })),
      kinds,
      templates: Object.fromEntries(kinds.map((k, i) => [k, templateList[i]])),
      sender: who.sender,
      reply_to: who.replyTo,
      mailbox_connected: who.mailboxConnected,
      max_alternatives: MAX_ALTERNATIVES,
      requests: (requestsRes.data ?? []).map(r => ({ ...r, status: shownStatus(r as { status: string; reply_due_at: string | null }, now) })),
      // An agent's emails for this task that a person has not approved yet.
      waiting_approval: waiting ?? 0,
    },
  })
}

interface SendItem { row_key?: unknown; rate_table?: unknown; rate_id?: unknown; details?: unknown; channel?: unknown }

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { supabase, tenant_id, user, role } = auth as typeof auth & { role?: string }
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })
  const denied = roleDenied(role, 'staff')
  if (denied) return denied
  const { id } = await params

  const body = await request.json().catch(() => ({}))
  const items: SendItem[] = Array.isArray(body.items) ? body.items.slice(0, MAX_PER_SEND + 1) : []
  if (!items.length) return NextResponse.json({ success: false, error: msg('Tick at least one supplier to ask') }, { status: 400 })
  if (items.length > MAX_PER_SEND) return NextResponse.json({ success: false, error: `At most ${MAX_PER_SEND} requests at a time` }, { status: 400 })

  const task = await loadTask(supabase, id)
  if (!task) return NextResponse.json({ success: false, error: msg('Task not found') }, { status: 404 })
  if (task.linked_type !== 'itinerary' || !task.linked_id) {
    return NextResponse.json({ success: false, error: msg('Only a task made from an itinerary can ask for rates') }, { status: 400 })
  }
  const kinds = kindsForTask(task.service_type)
  if (!kinds.length) return NextResponse.json({ success: false, error: msg('Rates are asked from an Accommodation, Transportation or Guides task') }, { status: 400 })

  const db = adminDb()
  const loaded = await loadRateRows(db, tenant_id, task.linked_id, kinds)
  if (!loaded) return NextResponse.json({ success: false, error: msg('Itinerary not found') }, { status: 404 })
  const who = await senderFor(db, tenant_id, user ?? null)
  const templates: Partial<Record<RateRequestKind, Awaited<ReturnType<typeof templateFor>>>> = {}
  const altCache = new Map<string, RateTarget[]>()
  const altCount = new Map<string, number>()

  type Result = (SendResult | { ok: true; id: string; reference: string; channel: 'whatsapp'; text: string; wa: string }) & { row_key: string; supplier?: string }
  const results: Array<Result> = []
  for (const item of items) {
    const rowKey = typeof item.row_key === 'string' ? item.row_key : ''
    const row = loaded.rows.find(r => r.key === rowKey)
    if (!row) { results.push({ ok: false, row_key: rowKey, error: msg('That line is no longer on the itinerary: reload') }); continue }

    // The row's own supplier, or one of its alternatives (same city and tier).
    let target: RateTarget | null = row.target
    let isAlternative = false
    const wantId = typeof item.rate_id === 'string' ? item.rate_id : null
    if (wantId && wantId !== row.target?.rate_id) {
      if (!altCache.has(row.key)) altCache.set(row.key, await alternativesFor(db, tenant_id, row))
      target = altCache.get(row.key)!.find(t => t.rate_id === wantId && t.rate_table === item.rate_table) ?? null
      isAlternative = true
      if (!target) { results.push({ ok: false, row_key: rowKey, error: msg('That supplier is not an alternative for this line') }); continue }
      const n = (altCount.get(row.key) ?? 0) + 1
      if (n > MAX_ALTERNATIVES) { results.push({ ok: false, row_key: rowKey, supplier: target.name, error: `At most ${MAX_ALTERNATIVES} alternatives per stay` }); continue }
      altCount.set(row.key, n)
    }
    if (!target) {
      results.push({ ok: false, row_key: rowKey, error: isServiceKind(row.kind) ? msg('No supplier is chosen for these lines on the trip') : msg('This stay is not priced from your rates, so there is no supplier on file to ask') })
      continue
    }
    const details = cleanDetails(item.details, row.details)
    const problem = detailsProblem(details)
    if (problem) { results.push({ ok: false, row_key: rowKey, supplier: target.name, error: problem }); continue }
    const template = templates[row.kind] ?? (templates[row.kind] = await templateFor(db, tenant_id, row.kind))

    if (item.channel === 'whatsapp') {
      const wa = waNumber(target.phone)
      if (!isServiceKind(row.kind)) { results.push({ ok: false, row_key: rowKey, supplier: target.name, error: msg('Hotels and cruises are asked by email') }); continue }
      if (!wa) { results.push({ ok: false, row_key: rowKey, supplier: target.name, error: `No phone number on file for ${target.name}` }); continue }
      const done = await recordWhatsAppRequest(db, {
        tenantId: tenant_id, taskId: task.id, itineraryId: task.linked_id, tripStart: loaded.trip.start_date,
        rowKey, kind: row.kind, rateTable: target.rate_table, rateId: target.rate_id, isAlternative,
        supplierId: target.supplier_id, supplierName: target.name, phone: target.phone!, details,
        compose: ref => buildWhatsApp(template, target!.name, details, who.sender, ref), userId: user?.id ?? null,
      })
      results.push(done.ok ? { ...done, channel: 'whatsapp', wa, row_key: rowKey, supplier: target.name } : { ...done, row_key: rowKey, supplier: target.name })
      continue
    }
    if (!target.email) { results.push({ ok: false, row_key: rowKey, supplier: target.name, error: `No email on file for ${target.name}: add one first` }); continue }

    const sent = await sendRateRequest(db, {
      tenantId: tenant_id, taskId: task.id, itineraryId: task.linked_id, tripStart: loaded.trip.start_date,
      rowKey, kind: row.kind, rateTable: target.rate_table, rateId: target.rate_id, isAlternative,
      supplierId: target.supplier_id, supplierName: target.name, to: target.email, details,
      compose: ref => buildEmail(template, target!.name, details, who.sender, ref),
      tenant: who.tenant, replyTo: who.replyTo, userId: user?.id ?? null,
    })
    results.push({ ...sent, row_key: rowKey, supplier: target.name })
  }

  const sentCount = results.filter(r => r.ok).length
  return NextResponse.json({ success: sentCount > 0, sent: sentCount, results }, { status: sentCount > 0 ? 200 : 422 })
}
