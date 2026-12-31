import { msg } from '@/lib/i18n/core'
import { ratesForTenant } from '@/lib/currency'
import { NextResponse } from 'next/server'
import { roleAllows } from '@/lib/api-role-gate'
import { evaluateDeleteGuard, DELETABLE_QUOTE_STATUSES, splitTripDocuments } from '@/lib/delete-guard'
import { createAuthenticatedClient, requireAuth } from '@/lib/supabase-server'
import { validateAssignee, notifyTripAssignment } from '@/lib/trip-assignee'
import { buildFrozenFx } from '@/lib/itinerary-fx'
import { getTenantRunCurrency } from '@/lib/rates/run-currency'
import { createBookingOnConfirm } from '@/lib/bookings/create-booking-on-confirm'
import type { Phrase } from '@/lib/i18n/core'
import { cruiseSailingGaps, type CruiseShip, type ItineraryCruiseDay } from '@/lib/rates/cruise-sailing'
import { shiftDateISO } from '@/lib/today'

/**
 * GET /api/itineraries/[id]
 * Get a single itinerary by ID
 * RLS policies enforce tenant isolation
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Use authenticated client - RLS will enforce tenant isolation
    const supabase = await createAuthenticatedClient()
    const { id } = await params

    const { data, error } = await supabase
      .from('itineraries')
      .select('*')
      .eq('id', id)
      // .single() fails on a deleted trip, so this answered 500 and never 404:
      // the Quote Builder took it for "offline" and stayed tied to it.
      .maybeSingle()

    if (error) throw error

    if (!data) {
      return NextResponse.json(
        { success: false, error: msg('Itinerary not found') },
        { status: 404 }
      )
    }

    // ?include=days → nest the itinerary's days (each with its services), e.g.
    // so the pricing grid can load an existing itinerary. Off by default.
    const url = new URL(request.url)
    if (url.searchParams.get('include') === 'days') {
      const { data: days } = await supabase
        .from('itinerary_days')
        // Hinted — two keys to itinerary_days make the bare embed ambiguous
        // (PGRST201), and this load (the grid's "load itinerary") came back
        // with no days at all.
        .select('*, itinerary_services!itinerary_services_day_id_fkey(*)')
        .eq('itinerary_id', id)
        .order('day_number', { ascending: true })
      ;(data as any).itinerary_days = days || []

      // A cruise that boards on a day its ship does not sail — a note, never a
      // blocker (parity with the calculator, migration 382). This screen does
      // not run the day engine, so the check lives here, off each cruise day's
      // own date and the nile_cruises rate its service line names.
      const dayRows = (days ?? []) as unknown as ItineraryCruiseDay[]
      const rateIds = [...new Set(
        dayRows.flatMap(d => (d.itinerary_services ?? [])
          .filter(s => s.rate_table === 'nile_cruises' && s.rate_id)
          .map(s => s.rate_id as string))
      )]
      if (rateIds.length > 0) {
        const { data: ships } = await supabase
          .from('nile_cruises')
          .select('id, ship_name, sailing_days')
          .in('id', rateIds)
        const shipRows = (ships ?? []) as unknown as Array<{ id: string; ship_name: string | null; sailing_days: unknown }>
        const byRateId = new Map<string, CruiseShip>(
          shipRows.map(s => [s.id, { ship_name: s.ship_name, sailing_days: s.sailing_days }])
        )
        ;(data as Record<string, unknown>).cruise_sailing_gaps = cruiseSailingGaps(dayRows, byRateId)
      }
    }

    return NextResponse.json({
      success: true,
      data
    })
  } catch (error) {
    console.error('Error fetching itinerary:', error)
    return NextResponse.json(
      {
        success: false,
        error: msg('Failed to fetch itinerary'),
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

/**
 * PUT /api/itineraries/[id]
 * Update an itinerary
 * RLS policies enforce tenant isolation
 */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Use authenticated client - RLS will enforce tenant isolation
    const supabase = await createAuthenticatedClient()
    const { id } = await params
    const body = await request.json()

    // Prepare update data - include ALL fields that might be sent
    const updateData: any = {
      updated_at: new Date().toISOString()
    }

    // Basic itinerary fields
    if (body.client_name !== undefined) updateData.client_name = body.client_name
    if (body.client_email !== undefined) updateData.client_email = body.client_email
    if (body.client_phone !== undefined) updateData.client_phone = body.client_phone
    if (body.trip_name !== undefined) updateData.trip_name = body.trip_name
    if (body.start_date !== undefined) updateData.start_date = body.start_date
    if (body.end_date !== undefined) updateData.end_date = body.end_date
    if (body.num_adults !== undefined) updateData.num_adults = body.num_adults
    if (body.num_children !== undefined) updateData.num_children = body.num_children
    if (body.total_cost !== undefined) updateData.total_cost = body.total_cost
    if (body.status !== undefined) updateData.status = body.status
    // Cancelling records when and why; reopening clears both.
    if (body.cancellation_reason !== undefined) updateData.cancellation_reason = body.cancellation_reason || null
    if (body.status === 'cancelled') updateData.cancelled_at = new Date().toISOString()
    else if (body.status !== undefined) { updateData.cancelled_at = null; updateData.cancellation_reason = null }
    if (body.notes !== undefined) updateData.notes = body.notes

    // Assignments consolidated (mig 289): the assigned_* columns are DERIVED
    // from itinerary_resources and the database rejects direct writes. This
    // was the second writer — refuse loudly rather than 500 on the trigger.
    if (body.assigned_guide_id !== undefined || body.assigned_vehicle_id !== undefined) {
      return NextResponse.json(
        {
          success: false,
          error: 'Assignments are managed through itinerary resources now — use POST /api/itinerary-resources. The assigned_* fields on the itinerary are derived automatically.',
        },
        { status: 400 }
      )
    }
    if (body.guide_notes !== undefined) updateData.guide_notes = body.guide_notes
    if (body.vehicle_notes !== undefined) updateData.vehicle_notes = body.vehicle_notes
    if (body.pickup_location !== undefined) updateData.pickup_location = body.pickup_location
    if (body.pickup_time !== undefined) updateData.pickup_time = body.pickup_time

    // Trip owner (migration 272). `null` clears the assignment; any other value
    // must be an active team member of the caller's tenant — RLS scopes the
    // lookup, so a foreign id simply isn't found.
    let newAssignee: string | null = null
    if (body.assigned_to !== undefined) {
      if (body.assigned_to === null || body.assigned_to === '') {
        updateData.assigned_to = null
      } else {
        const check = await validateAssignee(supabase, body.assigned_to)
        if (!check.ok) {
          return NextResponse.json({ success: false, error: check.error }, { status: 400 })
        }
        updateData.assigned_to = body.assigned_to
        newAssignee = body.assigned_to
      }
    }

    // FX FREEZE (P4): at the FIRST transition to 'confirmed', stamp the
    // active exchange-rate snapshot. Stamped once — a re-confirm or a later
    // status bounce never restamps; only the explicit reprice endpoint may.
    // Deploy-order safe: if the fx_frozen column does not exist yet
    // (migration 296 unapplied), the current row has no such key and the
    // freeze is skipped entirely.
    if (body.status === 'confirmed') {
      const { data: current } = await supabase
        .from('itineraries')
        .select('*')
        .eq('id', id)
        .maybeSingle()
      const row = current as (Record<string, unknown> & { status?: string }) | null
      if (row && 'fx_frozen' in row && row.fx_frozen == null && row.status !== 'confirmed') {
        const { data: fxAll } = await supabase
          .from('exchange_rates')
          .select('tenant_id, base_currency, target_currency, rate, is_active')
          .eq('is_active', true)
        // Shared rates plus this company's overrides (its own winning).
        const fxRates = ratesForTenant(fxAll, typeof row.tenant_id === 'string' ? row.tenant_id : null)
        if (fxRates && fxRates.length > 0) {
          const { data: { user: fxUser } } = await supabase.auth.getUser()
          const fxBase = typeof row.tenant_id === 'string'
            ? await getTenantRunCurrency(supabase, row.tenant_id)
            : undefined
          updateData.fx_frozen = buildFrozenFx(fxRates, fxUser?.id ?? null, 'confirm', undefined, fxBase)
        }
      }
    }

    // Read the current owner first so the notification only fires on a real
    // change (a PUT that resends the same assignee shouldn't re-notify).
    let previousAssignee: string | null = null
    if (newAssignee) {
      const { data: current } = await supabase
        .from('itineraries')
        .select('assigned_to')
        .eq('id', id)
        .maybeSingle()
      previousAssignee = (current as { assigned_to?: string | null } | null)?.assigned_to ?? null
    }

    const { data, error } = await supabase
      .from('itineraries')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    // New dates move what hangs off them: each day's date, and the bookings
    // made from this trip. Dragging a trip on the Booking Calendar moved the
    // itinerary alone — its booking kept the old dates.
    if (data && body.start_date !== undefined && typeof data.start_date === 'string' && data.start_date) {
      const start = data.start_date as string
      const { data: dayRows } = await supabase
        .from('itinerary_days').select('id, day_number').eq('itinerary_id', id)
      for (const d of dayRows ?? []) {
        const { error: dayError } = await supabase
          .from('itinerary_days').update({ date: shiftDateISO(start, (d.day_number ?? 1) - 1) }).eq('id', d.id)
        if (dayError) console.warn('[itinerary] moving a day date failed:', dayError.message)
      }
      const { error: bookingError } = await supabase
        .from('bookings')
        .update({ start_date: start, ...(data.end_date ? { end_date: data.end_date } : {}), updated_at: new Date().toISOString() })
        .eq('itinerary_id', id)
        .neq('status', 'cancelled')
      if (bookingError) console.warn('[itinerary] moving the booking dates failed:', bookingError.message)
    }

    // A cancelled trip's DRAFT supplier vouchers are cancelled with it (no
    // supplier has seen them), so they stop showing as work to send. Vouchers
    // already sent stay as they are: the supplier holds them, and marking them
    // cancelled here would hide that someone still has to tell the supplier.
    // The caller's client is RLS-scoped to the tenant.
    if (body.status === 'cancelled' && data) {
      const { error: voucherError } = await supabase
        .from('supplier_documents')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('itinerary_id', id)
        .eq('status', 'draft')
      if (voucherError) console.warn('[itinerary] cancelling draft vouchers failed:', voucherError.message)
    }

    if (newAssignee && newAssignee !== previousAssignee) {
      const row = data as { itinerary_code?: string | null; trip_name?: string | null }
      await notifyTripAssignment({
        assigneeId: newAssignee,
        tripLabel: row?.trip_name || row?.itinerary_code || 'this itinerary',
        kind: 'itinerary',
        link: `/itineraries/${id}`,
      })
    }

    // BOOKING ON CONFIRM (B-item 7): confirmation is the commercial event,
    // so it creates the booking — through the org's own deposit rule, never
    // a hardcoded 30%. A reason the itinerary cannot honestly be booked is
    // surfaced as booking_note, never allowed to block the confirm itself.
    let booking: Record<string, unknown> | null = null
    let bookingNote: string | null = null
    let bookingPhrase: Phrase | undefined
    let capacityFull = false
    if (body.status === 'confirmed') {
      const result = await createBookingOnConfirm(id, data as Record<string, unknown>, {
        // Over the Capacity Calendar only on a manager's or admin's say-so.
        overrideCapacity: body.override_capacity === true && roleAllows((await requireAuth()).role, 'manage'),
      })
      booking = result.booking
      bookingNote = result.note
      bookingPhrase = result.phrase
      capacityFull = result.capacityFull === true
    }

    return NextResponse.json({
      success: true,
      data,
      ...(booking ? { booking } : {}),
      ...(bookingNote ? { booking_note: bookingNote, booking_note_phrase: bookingPhrase } : {}),
      ...(capacityFull ? { capacity_full: true } : {}),
    })
  } catch (error) {
    console.error('Error updating itinerary:', error)
    return NextResponse.json(
      {
        success: false,
        error: msg('Failed to update itinerary'),
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/itineraries/[id]
 * Delete an itinerary and all related data
 * RLS policies enforce tenant isolation
 * Note: RLS policy requires 'manager' role or higher
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Use authenticated client - RLS will enforce tenant isolation and role permission
    const supabase = await createAuthenticatedClient()
    const { id } = await params

    // ────────────────────────────────────────────────────────────────────
    // WHY THIS WAS REWRITTEN
    // The old handler deleted itinerary_services, then itinerary_days, then
    // the itinerary — as three separate statements with no transaction. But
    // bookings.itinerary_id is ON DELETE RESTRICT, so if a booking existed
    // the FINAL delete raised 23503 AFTER the days and services were already
    // gone. The user saw a tidy "cannot delete" 409 while the itinerary
    // survived, gutted of its content, with a live booking pointing at it.
    // Reproduced against production before this fix.
    //
    // The database already deletes an itinerary correctly on its own:
    //   days, services, resources, shares, draft quotes → ON DELETE CASCADE
    //   bookings                                         → ON DELETE RESTRICT
    //   invoices, payments, commissions, expenses        → ON DELETE SET NULL
    //
    // So: (1) block up front on anything that must not be silently lost —
    // the RESTRICT relation (a raw 23503 is a poor message) AND the SET NULL
    // money relations (a successful delete would silently ORPHAN them). Then
    // (2) issue ONE delete and let the DB cascade the safe children in a
    // single atomic statement. Nothing is destroyed unless everything can be.
    // ────────────────────────────────────────────────────────────────────

    const [bookings, invoices, payments, commissions, quotes, expenses, supplierInvoices, documents] = await Promise.all([
      supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('itinerary_id', id),
      supabase.from('invoices').select('id', { count: 'exact', head: true }).eq('itinerary_id', id),
      supabase.from('payments').select('id', { count: 'exact', head: true }).eq('itinerary_id', id),
      supabase.from('commissions').select('id', { count: 'exact', head: true }).eq('itinerary_id', id),
      // Draft quotes cascade harmlessly; a LIVE quote the client has seen
      // (sent, viewed, accepted) must not vanish silently. A quote the team
      // has closed as Expired or Rejected may go with its itinerary (owner,
      // 12 Dec 2026: a wrong quote was sent, a corrected one replaced it, and
      // the wrong one could never be removed). Its customer link goes too.
      supabase.from('b2c_quotes').select('id', { count: 'exact', head: true })
        .eq('itinerary_id', id).not('status', 'in', `(${DELETABLE_QUOTE_STATUSES.join(',')})`),
      // Costs too: they were set to null and dropped out of the trip's P&L.
      supabase.from('expenses').select('id', { count: 'exact', head: true }).eq('itinerary_id', id),
      supabase.from('supplier_invoices').select('id', { count: 'exact', head: true }).eq('itinerary_id', id),
      // Supplier documents: SET NULL left them behind, unlinked (owner, 21 Dec
      // 2026). Drafts go with the trip; a sent or confirmed one blocks.
      supabase.from('supplier_documents').select('id, status').eq('itinerary_id', id),
    ])
    const tripDocs = splitTripDocuments(documents.data ?? [])

    const guard = evaluateDeleteGuard('itinerary', [
      { label: `${bookings.count} booking(s)`, count: bookings.count, error: bookings.error },
      { label: `${invoices.count} invoice(s)`, count: invoices.count, error: invoices.error },
      { label: `${payments.count} payment(s)`, count: payments.count, error: payments.error },
      { label: `${commissions.count} commission(s)`, count: commissions.count, error: commissions.error },
      { label: `${quotes.count} live quote(s) — mark the quote Expired or Rejected first`, count: quotes.count, error: quotes.error },
      { label: `${expenses.count} expense(s)`, count: expenses.count, error: expenses.error },
      { label: `${supplierInvoices.count} supplier invoice(s)`, count: supplierInvoices.count, error: supplierInvoices.error },
      { label: `${tripDocs.keptCount} sent or confirmed supplier document(s) — delete them from Documents first`, count: tripDocs.keptCount, error: documents.error },
    ])
    if (!guard.ok) {
      if (guard.kind === 'error') console.error('❌ Itinerary delete pre-check failed:', guard.label)
      return NextResponse.json(
        { success: false, error: guard.message },
        { status: guard.kind === 'error' ? 500 : 409 }
      )
    }

    // ONE statement. The database cascades days, services, resources, shares
    // and any draft quotes atomically; a RESTRICT that slipped in between the
    // check and here rolls the whole thing back rather than half-deleting.
    const { error } = await supabase.from('itineraries').delete().eq('id', id)

    if (error) {
      console.error('❌ Error deleting itinerary:', error)
      if (error.code === '23503') {
        return NextResponse.json({
          success: false,
          error: msg('Cannot delete this itinerary — a linked record was created while deleting. Nothing was deleted; please try again.'),
        }, { status: 409 })
      }
      throw error
    }

    // The trip is gone and its draft documents are now unlinked: remove them
    // by id. Done after the trip delete so a refused trip delete never loses
    // a draft; a failure here is reported, not hidden.
    if (tripDocs.draftIds.length > 0) {
      const { error: docsError } = await supabase
        .from('supplier_documents').delete().in('id', tripDocs.draftIds)
      if (docsError) {
        console.error('❌ Trip deleted but its draft documents were not:', docsError)
        return NextResponse.json({
          success: true,
          message: 'Itinerary deleted, but its draft supplier documents could not be removed. Delete them from Documents.',
        })
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Itinerary deleted successfully'
    })

  } catch (error: any) {
    console.error('❌ Error in DELETE:', error)
    return NextResponse.json(
      {
        success: false,
        error: msg('Failed to delete itinerary'),
        message: error.message
      },
      { status: 500 }
    )
  }
}
