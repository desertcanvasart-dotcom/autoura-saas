import { msg } from '@/lib/i18n/core'
import { isSentQuote } from '@/lib/pricing/resave-guard'
import { gateRole } from '@/lib/api-role-gate'
import { NextRequest, NextResponse } from 'next/server';
import { quoteSeasonFor } from '@/lib/quotes/quote-season'
import { FAMILY_TRAVELLERS_ERROR, quoteChildren } from '@/lib/quotes/quote-travellers';
import { priceB2cQuote, repriceFamilyQuote, b2cPriceInputError, b2cPriceInputsChanged } from '@/lib/quotes/b2c-quote-price';
import { createAuthenticatedClient, createAdminClient, requireAuth } from '@/lib/supabase-server';
import { applySale, tripCoupon, type TripCoupon } from '@/lib/promotions/server';
import { readQuoteSale, withoutSale } from '@/lib/promotions/sale';
import { isQuoteStatus, quoteStatusError } from '@/lib/quotes/quote-status'

/**
 * GET /api/quotes/b2c/[id]
 * Get a single B2C quote by ID
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Use authenticated client - RLS will enforce tenant isolation
    const supabase = await createAuthenticatedClient();

    // Verify authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({
        success: false,
        error: msg('Not authenticated')
      }, { status: 401 })
    }

    const { data: quote, error } = await supabase
      .from('b2c_quotes')
      .select(`
        *,
        clients (
          id,
          full_name,
          email,
          phone,
          nationality,
          language
        ),
        itineraries (
          id,
          itinerary_code,
          trip_name,
          start_date,
          end_date,
          total_days,
          num_adults,
          num_children,
          package_type,
          itinerary_days (
            *
          )
        )
      `)
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { success: false, error: msg('Quote not found') },
          { status: 404 }
        );
      }
      console.error('Error fetching B2C quote:', error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      quote
    });

  } catch (error: any) {
    console.error('B2C quote GET error:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/quotes/b2c/[id]
 * Update a B2C quote
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Viewers read; they do not change anything (lib/api-role-gate).
  const roleGate = await gateRole('staff')
  if (roleGate) return roleGate
  try {
    // Require authentication to get user info for versioning
    const authResult = await requireAuth();
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      );
    }

    const { supabase, user } = authResult;
    if (!supabase || !user) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      );
    }
    const { id } = await params;
    const body = await request.json();

    // Extract updatable fields
    const {
      num_travelers,
      tier,
      currency,
      total_cost,
      margin_percent,
      cost_breakdown,
      status,
      valid_until,
      internal_notes,
      client_notes,
      sent_via,
      sent_at,
      viewed_at,
      pdf_url
    } = body;

    const updateData: any = {};
    let saleNote: string | null = null;

    // Pricing fields
    if (num_travelers !== undefined) updateData.num_travelers = num_travelers;
    if (tier !== undefined) updateData.tier = tier;
    if (currency !== undefined) updateData.currency = currency;

    // The selling price and price per person are worked out here from the
    // base cost, margin, travellers and currency — never taken from the body
    // (lib/quotes/b2c-quote-price). Any of the four changing
    // reprices; the same values sent again leave the price as it is.
    if (total_cost !== undefined || margin_percent !== undefined || num_travelers !== undefined || currency !== undefined || valid_until !== undefined) {
      const { data: savedQuote } = await supabase
        .from('b2c_quotes')
        .select('quote_number, status, total_cost, margin_percent, num_travelers, currency, itinerary_id, selling_price, price_per_person, child_prices, valid_until, sale')
        .eq('id', id)
        .eq('tenant_id', authResult.tenant_id)
        .maybeSingle();
      // The sale price ends with the sale: the quote cannot outlive it.
      const sale = readQuoteSale(savedQuote?.sale);
      if (sale && valid_until !== undefined && (!valid_until || String(valid_until).slice(0, 10) > sale.ends_on)) {
        return NextResponse.json({ success: false, error: `This quote has a sale price until ${sale.ends_on}, so it cannot be valid for longer. To give it more time, take the sale off on the quote page first.` }, { status: 400 });
      }
      // Priced from the regular price; today's sale goes on again after.
      const currentQuote = savedQuote ? withoutSale(savedQuote) : null;
      if (!currentQuote) {
        return NextResponse.json({ success: false, error: msg('Quote not found') }, { status: 404 });
      }
      // With children the travellers' ages set the price: who travels is
      // changed in the Quote Builder, never by a number here.
      const children = quoteChildren(currentQuote);
      if (children.length && num_travelers !== undefined && Number(num_travelers) !== Number(currentQuote.num_travelers)) {
        return NextResponse.json({ success: false, error: FAMILY_TRAVELLERS_ERROR }, { status: 400 });
      }
      if (b2cPriceInputsChanged(currentQuote, { total_cost, margin_percent, num_travelers, currency })) {
        // The customer agreed this price; a booking may stand on it.
        if (currentQuote.status === 'accepted') {
          return NextResponse.json({ success: false, error: `${currentQuote.quote_number} was accepted, so its price stays as agreed. Make a new quote for another price.` }, { status: 409 });
        }
        // Another number of travellers needs its own vehicle, and shares the
        // guide differently: the old cost divided by a new number is no price.
        if (currentQuote.itinerary_id && num_travelers !== undefined && Number(num_travelers) !== Number(currentQuote.num_travelers)) {
          return NextResponse.json({ success: false, error: msg('To change the number of travellers, open the trip in the Quote Builder: the vehicle and the shared costs are priced again there.') }, { status: 400 });
        }
        // The customer has it: changed only when staff say so.
        if (isSentQuote('b2c', currentQuote.status) && body.update_sent !== true) {
          return NextResponse.json({ success: false, reason: 'sent', number: currentQuote.quote_number, error: `${currentQuote.quote_number} was already sent. Say whether to change it.` }, { status: 409 });
        }
        const cost = total_cost !== undefined ? total_cost : currentQuote.total_cost;
        const margin = margin_percent !== undefined ? margin_percent : currentQuote.margin_percent;
        const inputError = b2cPriceInputError(cost, margin);
        if (inputError) {
          return NextResponse.json({ success: false, error: inputError }, { status: 400 });
        }
        // The departure's seasonal premium, from the trip's start date now —
        // an edit reprices it like the rest of the price.
        let departure: string | null = null;
        let tourId: string | null = null;
        let coupon: TripCoupon | null = null;
        if (currentQuote.itinerary_id) {
          const { data: trip } = await supabase
            .from('itineraries')
            .select('id, start_date, tour_template_id, partner_id, client_id, coupon_code')
            .eq('id', currentQuote.itinerary_id)
            .eq('tenant_id', authResult.tenant_id)
            .maybeSingle();
          departure = trip?.start_date ?? null;
          tourId = trip?.partner_id ? null : trip?.tour_template_id ?? null;
          coupon = tripCoupon(trip);
        }
        const season = await quoteSeasonFor(authResult.tenant_id, departure);
        const priceInput = {
          totalCost: cost,
          marginPercent: margin,
          travelers: num_travelers !== undefined ? num_travelers : currentQuote.num_travelers,
          currency: currency !== undefined ? currency : currentQuote.currency,
          seasonPercent: season.season_percent,
        };
        const price = children.length
          ? repriceFamilyQuote({ selling_price: currentQuote.selling_price, price_per_person: currentQuote.price_per_person, children }, priceInput)
          : priceB2cQuote(priceInput);
        if (!price) {
          return NextResponse.json({ success: false, error: msg('This quote has no saved price to work from. Price the trip again in the Quote Builder.') }, { status: 400 });
        }
        const onSale = await applySale(supabase as never, authResult.tenant_id!, { tourId, departure, coupon }, {
          selling_price: price.selling_price, price_per_person: price.price_per_person,
          child_prices: 'child_prices' in price ? price.child_prices as never : null,
          num_travelers: Number(priceInput.travelers), currency: priceInput.currency || 'EUR',
          total_cost: Number(cost), season_percent: season.season_percent,
          // A date typed with this save is the one to keep; the sale's own end is not one.
          valid_until: valid_until !== undefined && valid_until !== savedQuote!.valid_until ? valid_until || null : currentQuote.valid_until,
        });
        Object.assign(updateData, price, { season_name: season.season_name, season_percent: season.season_percent }, onSale.fields);
        saleNote = onSale.refused;
        if (total_cost !== undefined) updateData.total_cost = Number(total_cost);
        if (margin_percent !== undefined) updateData.margin_percent = Number(margin_percent);
      }
    }

    if (cost_breakdown !== undefined) updateData.cost_breakdown = cost_breakdown;

    // Metadata fields
    if (status !== undefined && !isQuoteStatus('b2c', status)) {
      return NextResponse.json({ success: false, error: quoteStatusError('b2c') }, { status: 400 });
    }
    if (status !== undefined) updateData.status = status;
    // Repriced above: the date went with the price.
    if (valid_until !== undefined && !('sale' in updateData)) updateData.valid_until = valid_until;
    if (internal_notes !== undefined) updateData.internal_notes = internal_notes;
    if (client_notes !== undefined) updateData.client_notes = client_notes;
    if (sent_via !== undefined) updateData.sent_via = sent_via;
    if (sent_at !== undefined) updateData.sent_at = sent_at;
    if (viewed_at !== undefined) updateData.viewed_at = viewed_at;
    if (pdf_url !== undefined) updateData.pdf_url = pdf_url;

    // Add updated_at timestamp
    updateData.updated_at = new Date().toISOString();

    const { data: quote, error } = await supabase
      .from('b2c_quotes')
      .update(updateData)
      .eq('id', id)
      .eq('tenant_id', authResult.tenant_id)
      .select(`
        *,
        clients (
          id,
          full_name,
          email,
          phone
        ),
        itineraries (
          id,
          itinerary_code,
          trip_name
        )
      `)
      .single();

    if (error) {
      console.error('Error updating B2C quote:', error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    // Create a version snapshot after successful update
    try {
      const supabaseAdmin = createAdminClient();
      await supabaseAdmin.rpc('create_b2c_quote_version', {
        p_quote_id: id,
        p_changed_by: user?.id,
        p_change_reason: body.change_reason || 'Quote updated'
      });
    } catch (versionError: any) {
      console.error('Error creating quote version:', versionError);
      // Don't fail the request if versioning fails, just log it
    }

    return NextResponse.json({
      success: true,
      ...(saleNote ? { warnings: [saleNote] } : {}),
      quote
    });

  } catch (error: any) {
    console.error('B2C quote UPDATE error:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/quotes/b2c/[id]
 * Delete a B2C quote
 * Note: RLS policy requires 'manager' role or higher
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Viewers read; they do not change anything (lib/api-role-gate).
  const roleGate = await gateRole('staff')
  if (roleGate) return roleGate
  try {
    const { id } = await params;

    // Use authenticated client - RLS will enforce tenant isolation and role permission
    const supabase = await createAuthenticatedClient();

    // Verify authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({
        success: false,
        error: msg('Not authenticated')
      }, { status: 401 })
    }

    const { error } = await supabase
      .from('b2c_quotes')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting B2C quote:', error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Quote deleted successfully'
    });

  } catch (error: any) {
    console.error('B2C quote DELETE error:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
