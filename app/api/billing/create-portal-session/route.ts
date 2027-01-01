import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { createPortalSession } from '@/lib/stripe'

/**
 * POST /api/billing/create-portal-session
 * Create a Stripe Customer Portal session for managing subscription
 */
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }

    const { supabase, tenant_id, user } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }
    if (!supabase || !user) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }

    // Only owners can manage billing
    const { data: member } = await supabase
      .from('tenant_members')
      .select('role')
      .eq('tenant_id', tenant_id)
      .eq('user_id', user.id)
      .single()

    if (!member || member.role !== 'owner') {
      return NextResponse.json({
        success: false,
        error: msg('Only tenant owners can manage billing')
      }, { status: 403 })
    }

    // Get tenant subscription — read with the service role, which (since
    // migration 423) is the only writer of stripe_customer_id: a value a
    // signed-in owner could write would open another customer's portal.
    const { data: subscription, error: subError } = await createAdminClient()
      .from('tenant_subscriptions')
      .select('stripe_customer_id')
      .eq('tenant_id', tenant_id)
      .single()

    if (subError || !subscription) {
      return NextResponse.json({
        success: false,
        error: msg('No active subscription found. Please subscribe to a plan first.')
      }, { status: 404 })
    }

    // Create portal session
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://autoura.net'
    const returnUrl = `${appUrl}/settings/billing`

    const session = await createPortalSession(
      subscription.stripe_customer_id,
      returnUrl
    )

    return NextResponse.json({
      success: true,
      portal_url: session.url
    })
  } catch (error: any) {
    console.error('Error creating portal session:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}
