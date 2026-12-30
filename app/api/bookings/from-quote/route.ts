import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { bookQuote } from '@/lib/bookings/book-quote'
import { allowsIncomplete } from '@/lib/pricing/quote-completeness'
import { roleDenied } from '@/lib/api-role-gate'

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }
    const denied = roleDenied(authResult.role, 'staff')
    if (denied) return denied

    const { tenant_id, user } = authResult

    const adminClient = createAdminClient()
    const body = await request.json()
    const { quote_id, quote_type, deposit_percent: requestedDeposit } = body

    // Unvalidated, this reached `(total_amount * deposit_percent) / 100`
    // straight from the request body: -50 produces a negative deposit, 500
    // charges five times the trip.
    if (requestedDeposit !== undefined &&
        (typeof requestedDeposit !== 'number' || !Number.isFinite(requestedDeposit) ||
         requestedDeposit < 0 || requestedDeposit > 100)) {
      return NextResponse.json(
        { success: false, error: msg('deposit_percent must be a number between 0 and 100') },
        { status: 400 }
      )
    }

    // "They said yes" (saidYes): the quote is marked accepted as it is booked.
    const { status, json } = await bookQuote(adminClient, {
      tenant_id: tenant_id!, quote_id, quote_type, requestedDeposit,
      userId: user?.id ?? null,
      role: authResult.role,
      allowIncomplete: allowsIncomplete(body?.allow_incomplete),
      overrideCapacity: body?.override_capacity === true,
      saidYes: body?.said_yes === true,
    })
    return NextResponse.json(json, { status })
  } catch (error: any) {
    console.error('❌ Error in booking creation:', error)
    return NextResponse.json(
      { success: false, error: error?.message || msg('Internal server error') },
      { status: 500 }
    )
  }
}
