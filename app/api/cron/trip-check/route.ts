import { NextRequest, NextResponse } from 'next/server'
import { bearerMatches } from '@/lib/support/probe-auth'
import { createAdminClient } from '@/lib/supabase-server'
import { withJobRun } from '@/lib/support/job-runs'
import { notifyUserOnce } from '@/lib/notifications'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { tenantToday } from '@/lib/tenant-today'
import { attentionFingerprint, attentionKey, tripCheckItem } from '@/lib/dashboard/attention'
import { isCheckable, tripChecks, type TripBooking } from '@/lib/trip-check/rules'
import { loadTripFacts, TRIP_BOOKING_COLS } from '@/lib/trip-check/load'
import { morningBell, newsSince, problemsOf, type SeenProblems, type TripNews } from '@/lib/trip-check/morning'
import { syncTripTasks } from '@/lib/trip-check/tasks'
import { tripPeople } from '@/lib/trip-check/people'
import { loadPayData } from '@/lib/supplier-payments-server'
import { toPay } from '@/lib/supplier-payments'
import { supplierPayBell, type BellLine } from '@/lib/supplier-payments-morning'

// ============================================
// Trip check, every morning
// ============================================
// Daily (06:00 UTC), from the reminders cron service. The same checks as the
// booking's card, compared with last time (trip_check_states): each person
// gets one bell about their trips, only when something is new or became late.
// The seat that chases (Settings > Seats) gets one task per trip, kept up to
// date here and closed when its problems are solved (lib/trip-check/tasks).
// What was marked "Not needed" is left out. Nothing is sent to anyone outside.
// Supplier payments due ride along (lib/supplier-payments-morning).

const CRON_SECRET = process.env.CRON_SECRET
type Row = TripBooking & { tenant_id: string; booking_number: string | null; trip_name: string | null; assigned_to: string | null }
type Admin = ReturnType<typeof createAdminClient>

async function checkCompany(admin: Admin, tenantId: string, all: Row[]): Promise<number> {
  const today = await tenantToday(admin, tenantId)
  const rows = all.filter(b => isCheckable(b, today))
  if (rows.length === 0) { await syncTripTasks(admin, tenantId, []); return 0 }

  const { facts, failed } = await loadTripFacts(admin, rows, today)
  // Half a picture would forget problems, then ring for them again tomorrow.
  if (failed.length) throw new Error(`could not read ${failed.join(', ')}`)

  const [seenRows, aside, people] = await Promise.all([
    fetchAllPages<{ booking_id: string; problems: unknown }, { message: string }>((from, to) =>
      admin.from('trip_check_states').select('booking_id, problems').eq('tenant_id', tenantId).order('booking_id').range(from, to)),
    fetchAllPages<{ item_key: string; fingerprint: string }, { message: string }>((from, to) =>
      admin.from('dashboard_attention_dismissals').select('item_key, fingerprint').eq('tenant_id', tenantId).order('id').range(from, to)),
    tripPeople(admin, tenantId),
  ])
  if (seenRows.error || aside.error) throw new Error((seenRows.error ?? aside.error)!.message)
  const seen = new Map(seenRows.data.map(r => [r.booking_id, (r.problems ?? {}) as SeenProblems]))
  const marks = new Map(aside.data.map(r => [r.item_key, r.fingerprint]))

  const states: { booking_id: string; tenant_id: string; problems: SeenProblems; checked_at: string }[] = []
  const trips: Parameters<typeof syncTripTasks>[2][number][] = []
  const bells = new Map<string, TripNews[]>()
  for (const b of rows) {
    const checks = tripChecks(b, facts.get(b.id)!, today).filter(c => {
      const item = tripCheckItem(c, b)
      return marks.get(attentionKey(item)) !== attentionFingerprint(item)
    })
    trips.push({ booking: b, checks })
    const news = newsSince(seen.get(b.id) ?? {}, checks)
    states.push({ booking_id: b.id, tenant_id: tenantId, problems: problemsOf(checks), checked_at: new Date().toISOString() })
    if (news.length === 0) continue
    const label = [b.trip_name, b.booking_number].filter(Boolean).join(', ') || 'A trip'
    for (const login of people(b.assigned_to)) bells.set(login, [...(bells.get(login) ?? []), { bookingId: b.id, label, news }])
  }

  // Told first, remembered after: a bell that failed is tried again tomorrow.
  for (const [user_id, trips] of bells) {
    await notifyUserOnce({ user_id, dedupe_key: `trip-check:${tenantId}:${today}`, type: 'trip_check', ...morningBell(trips) })
  }
  const { error } = await admin.from('trip_check_states').upsert(states as never, { onConflict: 'booking_id' })
  if (error) throw new Error(`could not remember today's checks: ${error.message}`)
  // Last: a task that could not be written must not hold up the bells.
  const tasks = await syncTripTasks(admin, tenantId, trips)
  if (tasks.failed) throw new Error(`${tasks.failed} trip check task(s) could not be saved`)
  return bells.size
}

/** Supplier payments due (migration 541): managers and admins hear about all
 *  of them, the person looking after a booking about its own. */
async function payBells(admin: Admin, tenantId: string): Promise<number> {
  const today = await tenantToday(admin, tenantId)
  const data = await loadPayData(admin, tenantId)
  const lines = toPay({ ...data, today }).suppliers.flatMap(g => g.lines)
  if (!lines.length) return 0
  const [people, owners] = await Promise.all([
    tripPeople(admin, tenantId),
    fetchAllPages<{ id: string; assigned_to: string | null }, { message: string }>((from, to) =>
      admin.from('bookings').select('id, assigned_to').eq('tenant_id', tenantId).not('assigned_to', 'is', null).order('id').range(from, to)),
  ])
  if (owners.error) throw new Error(owners.error.message)
  const ownerOf = new Map(owners.data.map(b => [b.id, b.assigned_to]))
  const managers = people(null)
  const each = new Map<string, BellLine[]>()
  for (const l of lines) {
    const to = new Set([...managers, ...people(ownerOf.get(l.bookingId) ?? null)])
    for (const u of to) each.set(u, [...(each.get(u) ?? []), l])
  }
  let told = 0
  for (const [user_id, mine] of each) {
    const bell = supplierPayBell(mine, today)
    if (!bell) continue
    await notifyUserOnce({ user_id, dedupe_key: `supplier-pay:${tenantId}:${today}`, type: 'supplier_payment', ...bell })
    told++
  }
  return told
}

async function getHandler(request: NextRequest) {
  if (!bearerMatches(request.headers.get('authorization'), CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const admin = createAdminClient()
  // A day early: it may still be yesterday for some companies.
  const since = new Date(Date.now() - 864e5).toISOString().slice(0, 10)
  const { data, error } = await fetchAllPages<Row, { message: string }>((from, to) =>
    admin.from('bookings').select(`${TRIP_BOOKING_COLS}, tenant_id, booking_number, trip_name, assigned_to`)
      .in('status', ['pending_deposit', 'confirmed', 'paid_full', 'in_progress']).gte('end_date', since).order('id').range(from, to) as never)
  if (error) return NextResponse.json({ success: false, error: `Could not read the bookings: ${error.message}` }, { status: 500 })

  const companies = new Map<string, Row[]>()
  for (const b of data) companies.set(b.tenant_id, [...(companies.get(b.tenant_id) ?? []), b])
  // Companies whose last trip ended may still have a task to close.
  const { data: left, error: leftError } = await fetchAllPages<{ tenant_id: string }, { message: string }>((from, to) =>
    admin.from('tasks').select('tenant_id').eq('service_type', 'trip_check').in('status', ['todo', 'in_progress']).order('id').range(from, to) as never)
  if (leftError) console.error('[trip-check] could not look for leftover tasks:', leftError.message)
  for (const t of left ?? []) if (!companies.has(t.tenant_id)) companies.set(t.tenant_id, [])
  let told = 0
  const failures: string[] = []
  for (const [tenantId, rows] of companies) {
    try {
      told += await checkCompany(admin, tenantId, rows)
    } catch (e) {
      failures.push(`${tenantId}: ${e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)}`)
    }
  }
  // Supplier payments: every company with a line not yet settled, trip over or not.
  const { data: owing, error: owingError } = await fetchAllPages<{ tenant_id: string }, { message: string }>((from, to) =>
    admin.from('booking_supplier_status').select('tenant_id').is('pay_settled_at', null).order('id').range(from, to) as never)
  if (owingError) failures.push(`supplier payments: ${owingError.message}`)
  for (const tenantId of new Set((owing ?? []).map(r => r.tenant_id))) {
    try {
      told += await payBells(admin, tenantId)
    } catch (e) {
      failures.push(`${tenantId} supplier payments: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return NextResponse.json({ success: failures.length === 0, trips: data.length, told, failures, message: `${data.length} trip(s) checked, ${told} person(s) told` })
}

export const GET = withJobRun('trip-check', () => createAdminClient(), getHandler)
