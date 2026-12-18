// ============================================
// Trip cash, server side: reading a booking's cash and filing its costs
// ============================================
// Server only (service-role client): every read and write is scoped to the
// caller's company here, because the tables refuse writes from the browser
// (migration 540).

import type { SupabaseClient } from '@supabase/supabase-js'
import { loadFxContext } from '@/lib/fx-report'
import { convertOnDate } from '@/lib/fx-conversion'
import { nextDocumentNumber, insertWithUniqueRetry } from '@/lib/document-numbering'
import { checkContractUpload } from '@/lib/supplier-contracts'
import { safeKeySegment } from '@/lib/storage-key'
import { expenseCategory, suggestCash, type CashService, type FloatRow, type HolderRole } from '@/lib/trip-cash'

export const RECEIPTS_BUCKET = 'trip-cash-receipts'
export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024
const RECEIPT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

export const FLOAT_COLS = 'id, booking_id, holder_role, holder_name, holder_phone, currency, planned, given, given_on, settle_how, settle_amount, settled_at, note, created_at'
export const SPEND_COLS = 'id, float_id, booking_id, spent_on, description, amount, itinerary_service_id, receipt_path, receipt_type, expense_id, entered_via, status, created_at'

export interface CashBooking {
  id: string
  booking_number: string | null
  trip_name: string | null
  itinerary_id: string | null
  currency: string | null
  start_date: string | null
  end_date: string | null
  status: string | null
}

export async function bookingOf(db: SupabaseClient, tenantId: string, bookingId: string): Promise<CashBooking | null> {
  const { data, error } = await db.from('bookings')
    .select('id, booking_number, trip_name, itinerary_id, currency, start_date, end_date, status')
    .eq('id', bookingId).eq('tenant_id', tenantId).maybeSingle()
  if (error) throw new Error(`could not read the booking: ${error.message}`)
  return (data as CashBooking | null) ?? null
}

export async function floatOf(db: SupabaseClient, tenantId: string, floatId: string): Promise<(FloatRow & { booking_id: string }) | null> {
  const { data, error } = await db.from('trip_cash_floats').select(FLOAT_COLS).eq('id', floatId).eq('tenant_id', tenantId).maybeSingle()
  if (error) throw new Error(`could not read the cash: ${error.message}`)
  return (data as (FloatRow & { booking_id: string }) | null) ?? null
}

/** The trip's services with the date of their day, and who is on the booking. */
export async function tripContext(db: SupabaseClient, tenantId: string, b: CashBooking) {
  const [services, days, lines] = await Promise.all([
    b.itinerary_id
      ? db.from('itinerary_services')
        .select('id, service_type, service_name, quantity, total_cost, supplier_currency, supplier_cost_original, service_date, itinerary_day_id, day_id')
        .eq('itinerary_id', b.itinerary_id).eq('tenant_id', tenantId).limit(2000)
      : Promise.resolve({ data: [], error: null }),
    b.itinerary_id
      ? db.from('itinerary_days').select('id, date').eq('itinerary_id', b.itinerary_id).limit(400)
      : Promise.resolve({ data: [], error: null }),
    db.from('booking_supplier_status')
      .select('id, itinerary_service_id, supplier_type, supplier_name, resource_kind, assigned_guide_name, assigned_guide_phone, assigned_vehicle_plate, status')
      .eq('booking_id', b.id).eq('tenant_id', tenantId).limit(1000),
  ])
  for (const r of [services, days, lines]) if (r.error) throw new Error(`could not read the trip: ${r.error.message}`)

  const dateOf = new Map(((days.data ?? []) as Array<{ id: string; date: string | null }>).map(d => [d.id, d.date]))
  const svc = ((services.data ?? []) as Array<CashService & { itinerary_day_id: string | null; day_id: string | null }>).map(s => ({
    ...s, service_date: s.service_date ?? dateOf.get(s.itinerary_day_id ?? s.day_id ?? '') ?? null,
  }))
  const live = ((lines.data ?? []) as Array<Record<string, string | null>>).filter(l => !['cancelled', 'declined'].includes(String(l.status)))
  const covered = new Set(live.map(l => l.itinerary_service_id).filter((x): x is string => !!x))
  const ownCar = live.some(l => l.resource_kind === 'own' && /transport|transfer|car/i.test(String(l.supplier_type)))

  // Names to offer for each role.
  const people: Array<{ role: HolderRole; name: string; phone: string | null }> = []
  const add = (role: HolderRole, name: string | null | undefined, phone: string | null = null) => {
    const n = (name || '').trim()
    if (n && !people.some(p => p.role === role && p.name.toLowerCase() === n.toLowerCase())) people.push({ role, name: n, phone })
  }
  for (const l of live) {
    if (l.supplier_type === 'guide') add('guide', l.assigned_guide_name || l.supplier_name, l.assigned_guide_phone)
    else if (l.assigned_guide_name) add('guide', l.assigned_guide_name, l.assigned_guide_phone)
    if (l.resource_kind === 'own' && l.assigned_vehicle_plate) add('driver', `Driver, ${l.assigned_vehicle_plate}`)
  }
  return { services: svc, covered, ownCar, people }
}

/** The suggestion, with pounds from the trip's currency at today's rate. */
export async function suggestionFor(db: SupabaseClient, b: CashBooking, ctx: Awaited<ReturnType<typeof tripContext>>) {
  const trip = (b.currency || 'EUR').toUpperCase()
  const fx = await loadFxContext(db, { currencies: [trip, 'EGP', 'USD'], reportingCurrency: 'EGP' })
  return suggestCash({
    services: ctx.services, covered: ctx.covered, tripCurrency: trip, ownCar: ctx.ownCar,
    toPounds: (amount, from) => convertOnDate(fx.fxIndex, amount, from, 'EGP', null, fx.liveRate).amount,
  })
}

/** Store a receipt photo or PDF; returns its key, or a reason it was refused. */
export async function storeReceipt(db: SupabaseClient, tenantId: string, bookingId: string, file: File):
  Promise<{ ok: true; path: string; type: string } | { ok: false; error: string; status: number }> {
  if (file.size > MAX_RECEIPT_BYTES) return { ok: false, error: 'The receipt is too large (10 MB maximum).', status: 413 }
  if (!RECEIPT_TYPES.includes(file.type)) return { ok: false, error: 'Use a photo (JPEG, PNG, WEBP) or a PDF.', status: 415 }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const verdict = checkContractUpload(bytes, file.type)
  if (!verdict.ok) return { ok: false, error: 'The file does not look like a photo or a PDF.', status: 400 }
  const path = `${safeKeySegment(tenantId, 'tenant')}/${safeKeySegment(bookingId, 'booking')}/${crypto.randomUUID()}.${verdict.ext}`
  let up = await db.storage.from(RECEIPTS_BUCKET).upload(path, bytes, { contentType: verdict.type, upsert: false })
  if (up.error && /not found/i.test(up.error.message)) {
    // Migration 540 makes the bucket; this covers storage set up without it.
    await db.storage.createBucket(RECEIPTS_BUCKET, { public: false, fileSizeLimit: MAX_RECEIPT_BYTES, allowedMimeTypes: RECEIPT_TYPES })
    up = await db.storage.from(RECEIPTS_BUCKET).upload(path, bytes, { contentType: verdict.type, upsert: false })
  }
  if (up.error) {
    console.error('trip cash receipt upload:', up.error.message)
    return { ok: false, error: 'The receipt could not be saved.', status: 500 }
  }
  return { ok: true, path, type: verdict.type }
}

/** The paid trip cost a cash payment becomes. */
export async function fileExpense(db: SupabaseClient, tenantId: string, args: {
  booking: CashBooking; holderName: string; currency: string; amount: number; spentOn: string
  description: string; serviceId: string | null; serviceType: string | null; spendId: string; hasReceipt: boolean
}): Promise<string> {
  const { data, error } = await insertWithUniqueRetry({
    generateRow: async () => ({
      tenant_id: tenantId,
      expense_number: await nextDocumentNumber({ supabase: db, tenantId, prefix: 'EXP', table: 'expenses', column: 'expense_number' }),
      itinerary_id: args.booking.itinerary_id,
      itinerary_service_id: args.serviceId,
      category: expenseCategory(args.serviceType, args.description),
      description: args.description,
      amount: args.amount,
      currency: args.currency,
      expense_date: args.spentOn,
      payment_date: args.spentOn,
      status: 'paid',
      payment_method: 'cash',
      supplier_name: args.holderName,
      notes: `Trip cash, ${args.booking.booking_number ?? 'booking'}`,
      receipt_url: args.hasReceipt ? `/api/trip-cash/spends/${args.spendId}/receipt` : null,
    }),
    insert: async row => await db.from('expenses').insert([row]).select('id').single(),
  })
  if (error || !data) throw new Error(`could not file the cost: ${(error as { message?: string } | null)?.message ?? 'no row'}`)
  return (data as { id: string }).id
}
