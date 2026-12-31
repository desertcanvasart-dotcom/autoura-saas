import { createAdminClient } from '@/lib/supabase-server'
import { bookingCapacityProblems, describeCapacityProblems } from '@/lib/capacity/booking-capacity'
import { otherVersionBooking } from '@/lib/quotes/quote-variants'
import { itineraryBookingFacts } from '@/lib/bookings/booking-on-confirm'
import { pastTripProblem } from '@/lib/bookings/past-trip'
import { ENGLISH, msg, type Phrase, type Vars } from '@/lib/i18n/core'
import { resolveDepositRule } from '@/lib/bookings/deposit-rule'
import { syncBookingSuppliers } from '@/lib/bookings/booking-suppliers'
import { roundToCurrency } from '@/lib/currency-totals'
import { shiftDateISO } from '@/lib/today'
import { tenantToday } from '@/lib/tenant-today'

const ALREADY_BOOKED = msg('This itinerary already has booking {number}.')
/** The note in English, with its parts for a screen in another language. */
const said = (text: string, vars: Vars) => ({ note: ENGLISH.t(text, vars), phrase: { text, vars } })

/**
 * Create the booking a freshly-confirmed itinerary implies (B-item 7).
 *
 * Never throws and never blocks the confirm: any reason a booking cannot
 * honestly exist comes back as `note` for the operator. The tenant-scoped
 * itinerary row has already been fetched through RLS; the insert runs on
 * the admin client with that row's tenant_id (bookings writes follow the
 * same pattern as /api/bookings/from-quote).
 */
export async function createBookingOnConfirm(
  itineraryId: string,
  itinerary: Record<string, unknown>,
  options: { overrideCapacity?: boolean } = {},
): Promise<{ booking: Record<string, unknown> | null; note: string | null; phrase?: Phrase; capacityFull?: boolean }> {
  try {
    const tenantId = itinerary.tenant_id
    if (typeof tenantId !== 'string') {
      return { booking: null, note: msg('Booking not created: could not resolve the tenant.') }
    }
    const admin = createAdminClient()

    // Any existing booking for this itinerary — quote-born or direct —
    // means the money is already frozen somewhere; never create a second.
    const { data: existing } = await admin
      .from('bookings')
      .select('id, booking_number')
      .eq('itinerary_id', itineraryId)
      .eq('tenant_id', tenantId)
      .limit(1)
      .maybeSingle()
    if (existing) {
      return {
        booking: null,
        ...said(ALREADY_BOOKED, { number: existing.booking_number }),
      }
    }

    // Each version of a quote is its own trip, and still one sale.
    const other = await otherVersionBooking(admin as never, tenantId, itineraryId)
    if (other) {
      return { booking: null, ...said(msg('Booking not created: another version of this trip is already booked as {number}.'), { number: other.booking_number }) }
    }

    const facts = itineraryBookingFacts(itinerary)
    if (!facts.ok) {
      return { booking: null, ...said(msg('Booking not created: {reason}.'), { reason: facts.reason }) }
    }

    // The company's own day: on the UTC server, a booking made in Tokyo
    // before 09:00 was dated yesterday and its deadline a day early.
    const today = await tenantToday(admin, tenantId)
    const past = pastTripProblem(facts.value.start_date, today)
    if (past) return { booking: null, note: `Booking not created. ${past}, then create the booking.`, phrase: { text: msg('Booking not created: the trip starts in the past. Change its dates, then create the booking.') } }

    // The Capacity Calendar: a full or closed day takes no booking unless a
    // manager or admin confirmed with override (lib/capacity/booking-capacity).
    // The itinerary is still confirmed; the note says why there is no booking.
    if (!options.overrideCapacity) {
      const problems = await bookingCapacityProblems(admin, tenantId, facts.value.start_date, facts.value.end_date)
      if (problems.length > 0) {
        return {
          booking: null,
          note: `Booking not created: the Capacity Calendar is ${describeCapacityProblems(problems)}. Free a day or raise its limit; a manager or admin can book it anyway.`,
          phrase: { text: msg('Booking not created: the Capacity Calendar is full or closed on a day of this trip. Free a day or raise its limit; a manager or admin can book it anyway.') },
          capacityFull: true,
        }
      }
    }

    const { data: tenantRow } = await admin
      .from('tenants')
      .select('deposit_percent, deposit_due_days, day_tour_deposit_percent')
      .eq('id', tenantId)
      .maybeSingle()
    // A day tour takes the company's day-tour deposit when it has one (505).
    const rule = resolveDepositRule({ tenant: tenantRow, dayTour: itinerary.package_type === 'day-trips' })

    const { data: bookingNumber, error: numberError } = await admin.rpc('generate_booking_number')
    if (numberError || !bookingNumber) {
      return { booking: null, note: msg('Booking not created: could not generate a booking number.') }
    }

    const deposit_amount = roundToCurrency((facts.value.total_amount * rule.depositPercent) / 100, facts.value.currency)
    const { data: booking, error: insertError } = await admin
      .from('bookings')
      .insert({
        tenant_id: tenantId,
        itinerary_id: itineraryId,
        quote_id: null,
        quote_type: null,
        client_id: (itinerary.client_id as string | null) ?? null,
        booking_number: bookingNumber,
        booking_date: today,
        trip_name: facts.value.trip_name,
        start_date: facts.value.start_date,
        end_date: facts.value.end_date,
        total_days: facts.value.total_days,
        num_travelers: facts.value.num_travelers,
        total_amount: facts.value.total_amount,
        currency: facts.value.currency,
        payment_terms: `${rule.depositPercent}% deposit due within ${rule.depositDueDays} day${rule.depositDueDays === 1 ? '' : 's'}, balance before departure`,
        deposit_amount,
        deposit_percent: rule.depositPercent,
        total_paid: 0,
        balance_due: facts.value.total_amount,
        status: 'pending_deposit',
        payment_deadline: shiftDateISO(today, rule.depositDueDays),
      })
      .select()
      .single()

    if (insertError) {
      // 23505 on uq_bookings_direct_per_itinerary: a concurrent confirm won
      // the race — return ITS booking, the itinerary is booked either way.
      if (insertError.code === '23505') {
        const { data: raced } = await admin
          .from('bookings')
          .select('id, booking_number')
          .eq('itinerary_id', itineraryId)
          .eq('tenant_id', tenantId)
          .maybeSingle()
        if (raced) {
          return { booking: null, ...said(ALREADY_BOOKED, { number: raced.booking_number }) }
        }
      }
      console.error('booking-on-confirm insert failed:', insertError)
      return { booking: null, note: msg('Booking not created: the insert failed — see server logs.') }
    }

    // Its suppliers, listed from the itinerary straight away. Best effort:
    // the booking stands either way, and the Suppliers tab can re-sync.
    const synced = await syncBookingSuppliers(admin, tenantId, String(booking.id))
    if (!synced.ok) console.error('booking-on-confirm supplier sync failed:', synced.error)

    return { booking, note: null }
  } catch (err) {
    console.error('booking-on-confirm failed:', err)
    return { booking: null, note: msg('Booking not created: unexpected error — see server logs.') }
  }
}
