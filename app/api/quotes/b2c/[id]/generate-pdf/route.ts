import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server';
import { confirmedKeys } from '@/lib/pricing/expired-prices';
import { expiredGate } from '@/lib/pricing/expired-check';
import { loadDocumentIdentity } from '@/lib/document-identity'
import { createAdminClient, createAuthenticatedClient, requireAuth } from '@/lib/supabase-server';
import { renderToBuffer } from '@react-pdf/renderer';
import B2CQuotePDF from '@/components/pdf/B2CQuotePDF';
import { b2cPdfProps } from '@/lib/customer-language/quote-pdf';
import React from 'react';
import type { Json, Tables } from '@/types/database.types';
import { costsDenied, gateRole } from '@/lib/api-role-gate'
import { allowsIncomplete, gapRefusal } from '@/lib/pricing/quote-completeness'
import { loadQuotePrices } from '@/lib/quotes/quote-prices'

type PdfQuote = React.ComponentProps<typeof B2CQuotePDF>['quote'];

type QuoteWithRelations = Tables<'b2c_quotes'> & {
  clients: Pick<
    Tables<'clients'>,
    'id' | 'full_name' | 'email' | 'phone' | 'nationality'
  > | null;
  itineraries: Pick<
    Tables<'itineraries'>,
    'id' | 'itinerary_code' | 'trip_name' | 'start_date' | 'end_date' | 'total_days' | 'own_hotels'
  > | null;
};

function toCostBreakdown(value: Json | null): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] => typeof entry[1] === 'number'
    )
  );
}

// B2CQuotePDF's props declare non-null display fields; reconcile the fetched
// row (nullable columns) to that shape without changing what gets rendered.
function toPdfQuote(quote: QuoteWithRelations): PdfQuote {
  return {
    quote_number: quote.quote_number,
    num_travelers: quote.num_travelers,
    tier: quote.tier,
    selling_price: quote.selling_price,
    price_per_person: quote.price_per_person,
    child_prices: quote.child_prices,
    sale: quote.sale,
    variant_choices: quote.variant_choices,
    total_cost: quote.total_cost,
    margin_percent: quote.margin_percent,
    currency: quote.currency,
    cost_breakdown: toCostBreakdown(quote.cost_breakdown),
    valid_until: quote.valid_until,
    created_at: quote.created_at ?? '',
    client_notes: quote.client_notes,
    clients: quote.clients
      ? {
          full_name: quote.clients.full_name ?? '',
          email: quote.clients.email ?? '',
          phone: quote.clients.phone ?? '',
          nationality: quote.clients.nationality ?? '',
        }
      : null,
    itineraries: quote.itineraries
      ? {
          itinerary_code: quote.itineraries.itinerary_code,
          trip_name: quote.itineraries.trip_name ?? '',
          start_date: quote.itineraries.start_date ?? '',
          end_date: quote.itineraries.end_date ?? '',
          total_days: quote.itineraries.total_days ?? 0,
          own_hotels: quote.itineraries.own_hotels,
        }
      : null,
  };
}

/** Services with no price, and prices used outside their dates, are asked about; a hotel or ship with none is refused. */
async function missingPrices(request: NextRequest, db: Parameters<typeof loadQuotePrices>[0], tenantId: string, quote: { itinerary_id?: unknown }, userId: string) {
  const prices = await loadQuotePrices(db, tenantId, 'b2c', quote);
  if (!prices.ok) return NextResponse.json({ success: false, error: prices.error }, { status: prices.status });
  const allowed = allowsIncomplete(new URL(request.url).searchParams.get('allow_incomplete'));
  const refused = gapRefusal(prices.completeness, allowed, { of: 'This quote has', hint: '' });
  if (refused) return NextResponse.json({ ...refused, error: refused.error.trim() }, { status: 422 });
  const confirmed = confirmedKeys(new URL(request.url).searchParams.get('confirm_expired'));
  const expired = await expiredGate(createAdminClient() as never, tenantId, { itinerary_id: quote.itinerary_id }, { userId, confirmed });
  return expired ? NextResponse.json(expired.json, { status: expired.status }) : null;
}

/**
 * POST /api/quotes/b2c/[id]/generate-pdf
 * Generate PDF for a B2C quote and store it in Supabase storage
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const gate = await gateRole('staff');
    if (gate) return gate;
    const { id: quoteId } = await params;

    // Authenticate and get user
    const { supabase, user, tenant_id } = await requireAuth();

    if (!supabase || !user || !tenant_id) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      );
    }

    // The tenant requireAuth() resolved (one membership rule, and the
    // impersonated tenant for a super admin) — never a second lookup.
    const tenantId = tenant_id;

    // Fetch the quote with related data
    const { data: quote, error: quoteError } = await supabase
      .from('b2c_quotes')
      .select(`
        *,
        clients (
          id,
          full_name,
          email,
          phone,
          nationality
        ),
        itineraries (
          id,
          itinerary_code,
          trip_name,
          start_date,
          end_date,
          total_days,
          own_hotels
        )
      `)
      .eq('id', quoteId)
      .eq('tenant_id', tenantId)
      .single();

    if (quoteError || !quote) {
      return NextResponse.json(
        { success: false, error: msg('Quote not found') },
        { status: 404 }
      );
    }

    const refused = await missingPrices(request, supabase as never, tenantId, quote, user.id);
    if (refused) return refused;

    // Generate PDF using React PDF renderer
    const pdfBuffer = await renderToBuffer(
      React.createElement(B2CQuotePDF, {
        quote: toPdfQuote(quote),
        company: await loadDocumentIdentity(tenantId),
        ...(await b2cPdfProps(createAdminClient() as never, tenantId, quote as Record<string, unknown>)),
      }) as any
    );

    // Generate storage path
    const fileName = `${tenantId}/b2c/${quoteId}.pdf`;

    // Upload to Supabase storage
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('quote-pdfs')
      .upload(fileName, pdfBuffer, {
        contentType: 'application/pdf',
        upsert: true, // Overwrite if exists
      });

    if (uploadError) {
      console.error('Error uploading PDF:', uploadError);
      return NextResponse.json(
        { success: false, error: msg('Failed to upload PDF to storage') },
        { status: 500 }
      );
    }

    // quote-pdfs is PRIVATE (migration 004): a public URL of it opens for
    // nobody. A signed link, valid for a week, as the WhatsApp sends use.
    const { data: signed, error: signError } = await supabase.storage
      .from('quote-pdfs')
      .createSignedUrl(fileName, 7 * 24 * 60 * 60);
    if (signError || !signed?.signedUrl) {
      console.error('Error signing PDF URL:', signError);
      return NextResponse.json(
        { success: false, error: msg('PDF stored, but a link to it could not be made') },
        { status: 500 }
      );
    }
    const pdfUrl = signed.signedUrl;

    // Update quote with PDF URL
    const { error: updateError } = await supabase
      .from('b2c_quotes')
      .update({
        pdf_url: pdfUrl,
        pdf_generated_at: new Date().toISOString(),
      })
      .eq('id', quoteId);

    if (updateError) {
      console.error('Error updating quote with PDF URL:', updateError);
      // PDF was generated but failed to save URL - not critical
    }

    return NextResponse.json({
      success: true,
      pdf_url: pdfUrl,
      message: 'PDF generated successfully',
    });
  } catch (error: any) {
    console.error('PDF generation error:', error);
    return NextResponse.json(
      { success: false, error: error.message || msg('Failed to generate PDF') },
      { status: 500 }
    );
  }
}

/**
 * GET /api/quotes/b2c/[id]/generate-pdf
 * Generate and download PDF for a B2C quote
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: quoteId } = await params;

    // Authenticate and get user
    const { supabase, user, tenant_id, role } = await requireAuth();

    if (!supabase || !user || !tenant_id) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      );
    }
    // Its file name and figures come from a row that holds our costs.
    const hidden = costsDenied(role);
    if (hidden) return hidden;

    // The tenant requireAuth() resolved (one membership rule, and the
    // impersonated tenant for a super admin) — never a second lookup.
    const tenantId = tenant_id;

    // Fetch the quote with related data
    const { data: quote, error: quoteError } = await supabase
      .from('b2c_quotes')
      .select(`
        *,
        clients (
          id,
          full_name,
          email,
          phone,
          nationality
        ),
        itineraries (
          id,
          itinerary_code,
          trip_name,
          start_date,
          end_date,
          total_days,
          own_hotels
        )
      `)
      .eq('id', quoteId)
      .eq('tenant_id', tenantId)
      .single();

    if (quoteError || !quote) {
      return NextResponse.json(
        { success: false, error: msg('Quote not found') },
        { status: 404 }
      );
    }

    const refused = await missingPrices(request, supabase as never, tenantId, quote, user.id);
    if (refused) return refused;

    // Generate PDF using React PDF renderer
    const pdfBuffer = await renderToBuffer(
      React.createElement(B2CQuotePDF, {
        quote: toPdfQuote(quote),
        company: await loadDocumentIdentity(tenantId),
        ...(await b2cPdfProps(createAdminClient() as never, tenantId, quote as Record<string, unknown>)),
      }) as any
    );

    // Return PDF as downloadable file
    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="quote-${quote.quote_number}.pdf"`,
      },
    });
  } catch (error: any) {
    console.error('PDF generation error:', error);
    return NextResponse.json(
      { success: false, error: error.message || msg('Failed to generate PDF') },
      { status: 500 }
    );
  }
}
