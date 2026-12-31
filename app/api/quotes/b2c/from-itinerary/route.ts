import { msg } from '@/lib/i18n/core'
import { pricedWithChildren } from '@/lib/quotes/quote-travellers';
import { NextRequest, NextResponse } from 'next/server';
import { quoteSeasonFor } from '@/lib/quotes/quote-season'
import { requireAuth, createAdminClient } from '@/lib/supabase-server';
import { priceB2cQuote } from '@/lib/quotes/b2c-quote-price';
import { applySale, tripCoupon } from '@/lib/promotions/server';
import { recordsInTenant } from '@/lib/quotes/records-in-tenant';
import { roleDenied } from '@/lib/api-role-gate'

/**
 * POST /api/quotes/b2c/from-itinerary
 * Create a B2C quote from an existing itinerary
 *
 * This endpoint takes an itinerary and calculates B2C pricing
 * based on the number of travelers, tier, and margin percentage.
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
    const denied = roleDenied(authResult.role, 'staff')
    if (denied) return denied

    // Admin client with explicit tenant scoping (auth gate above is the security boundary)
    const supabase = createAdminClient()

    const body = await request.json();
    const {
      itinerary_id,
      client_id,
      num_travelers,
      tier,
      margin_percent,
      currency,
      valid_until
    } = body;

    // Validation
    // A 0% margin (an at-cost trip) is a margin; only a missing one is not.
    if (!itinerary_id || !num_travelers || !tier || margin_percent === undefined || margin_percent === null || margin_percent === '') {
      return NextResponse.json(
        { success: false, error: msg('Missing required fields: itinerary_id, num_travelers, tier, margin_percent') },
        { status: 400 }
      );
    }

    // 1. Fetch the itinerary with all its services (tenant-scoped)
    const { data: itinerary, error: itinError } = await supabase
      .from('itineraries')
      .select(`
        *,
        itinerary_days (*),
        itinerary_services (*)
      `)
      .eq('id', itinerary_id)
      .eq('tenant_id', authResult.tenant_id)
      .maybeSingle();

    if (itinError || !itinerary) {
      return NextResponse.json(
        { success: false, error: msg('Itinerary not found') },
        { status: 404 }
      );
    }

    // A trip priced with child prices: this route splits the total equally,
    // which is nobody's price. The Quote Builder makes that quote.
    if (pricedWithChildren(itinerary)) {
      return NextResponse.json(
        { success: false, error: msg('This trip has child prices. Make its quote in the Quote Builder.') },
        { status: 400 }
      );
    }

    // A client named in the body must be this tenant's own: the insert below
    // uses the admin client, its embed would return another tenant's client
    // name, email and phone, and the quote's sends would go to that client
    // (documents audit, round 12 — the B2C POST already checks this).
    const clientCheck = await recordsInTenant(supabase, authResult.tenant_id, { client_id })
    if (!clientCheck.ok) {
      return NextResponse.json({ success: false, error: clientCheck.error }, { status: clientCheck.status });
    }

    // 2. Calculate costs from services
    const services = itinerary.itinerary_services || [];

    // Group costs by type
    const costBreakdown: any = {
      accommodation: 0,
      transportation: 0,
      entrance_fees: 0,
      guide: 0,
      meals: 0,
      tips: 0,
      flights: 0,
      miscellaneous: 0
    };

    services.forEach((service: any) => {
      const cost = parseFloat(service.total_cost || 0);

      switch (service.service_type) {
        case 'accommodation':
          costBreakdown.accommodation += cost;
          break;
        case 'transportation':
        case 'transfer':
          costBreakdown.transportation += cost;
          break;
        case 'entrance_fee':
          costBreakdown.entrance_fees += cost;
          break;
        case 'guide':
          costBreakdown.guide += cost;
          break;
        case 'meal':
          costBreakdown.meals += cost;
          break;
        case 'tip':
          costBreakdown.tips += cost;
          break;
        case 'flight':
          costBreakdown.flights += cost;
          break;
        default:
          costBreakdown.miscellaneous += cost;
      }
    });

    // Calculate totals
    const total_cost = Object.values(costBreakdown).reduce((sum: number, val: any) => sum + val, 0);
    // In the currency's own units (lib/quotes/b2c-quote-price): whole yen.
    // The departure's seasonal premium (Settings → Seasonal Premiums), on the
    // price after margin — it used to apply in the B2B Calculator only.
    const season = await quoteSeasonFor(authResult.tenant_id, itinerary.start_date);
    const { selling_price, price_per_person, season_premium } = priceB2cQuote({
      totalCost: total_cost, marginPercent: margin_percent, travelers: num_travelers, currency,
      seasonPercent: season.season_percent,
    });
    // Margin is margin; the premium is reported as its own line.
    const margin_amount = selling_price - season_premium - total_cost;

    // Today's sale on the trip's tour, if any (never a partner's trip).
    const { fields: onSale, refused: saleNote } = await applySale(
      supabase as never, authResult.tenant_id!,
      { tourId: itinerary.partner_id ? null : itinerary.tour_template_id, departure: itinerary.start_date, coupon: tripCoupon(itinerary) },
      {
        selling_price, price_per_person, child_prices: null, num_travelers: Number(num_travelers), currency: currency || 'EUR',
        total_cost, season_percent: season.season_percent, valid_until: valid_until || null,
      },
    );

    // 3. Generate quote number (requires admin client for RPC)
    const { data: quoteNumber, error: seqError } = await supabase
      .rpc('generate_b2c_quote_number');

    if (seqError) {
      console.error('Error generating quote number:', seqError);
      return NextResponse.json(
        { success: false, error: msg('Failed to generate quote number') },
        { status: 500 }
      );
    }

    // 4. Create the B2C quote
    const { data: quote, error: quoteError } = await supabase
      .from('b2c_quotes')
      .insert({
        tenant_id: authResult.tenant_id,
        itinerary_id,
        client_id: client_id || itinerary.client_id,
        // Attribution (mig 269): the staff member creating the quote.
        created_by: authResult.user!.id,
        quote_number: quoteNumber,
        num_travelers,
        tier,
        total_cost,
        margin_percent,
        season_name: season.season_name,
        season_percent: season.season_percent,
        season_premium,
        currency: currency || 'EUR',
        cost_breakdown: costBreakdown,
        selling_price: onSale.selling_price,
        price_per_person: onSale.price_per_person,
        valid_until: onSale.valid_until,
        sale: onSale.sale as never,
        status: 'draft'
      })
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
          trip_name,
          start_date,
          end_date,
          total_days
        )
      `)
      .single();

    if (quoteError) {
      console.error('Error creating B2C quote:', quoteError);
      return NextResponse.json(
        { success: false, error: quoteError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      quote,
      ...(saleNote ? { warnings: [saleNote] } : {}),
      calculation: {
        total_cost,
        margin_amount,
        margin_percent,
        season_name: season.season_name,
        season_percent: season.season_percent,
        season_premium,
        selling_price,
        price_per_person,
        cost_breakdown: costBreakdown
      }
    }, { status: 201 });

  } catch (error: any) {
    console.error('B2C quote from itinerary error:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
