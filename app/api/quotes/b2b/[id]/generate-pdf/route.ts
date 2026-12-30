import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server';
import { confirmedKeys } from '@/lib/pricing/expired-prices';
import { expiredGate, sentRecord } from '@/lib/pricing/expired-check';
import type { PriceTable } from '@/lib/quotes/price-table';
import { loadDocumentIdentity } from '@/lib/document-identity'
import { createAdminClient, createAuthenticatedClient, requireAuth } from '@/lib/supabase-server';
import { renderToBuffer } from '@react-pdf/renderer';
import B2BQuotePDF from '@/components/pdf/B2BQuotePDF';
import React from 'react';
import type { Tables } from '@/types/database.types';
import { quoteCompleteness, allowsIncomplete, describeGaps } from '@/lib/pricing/quote-completeness';
import { gateRole } from '@/lib/api-role-gate'

type B2BQuoteWithRelations = Tables<'b2b_quotes'> & {
  b2b_partners: Pick<
    Tables<'b2b_partners'>,
    'id' | 'company_name' | 'partner_code' | 'contact_name' | 'email' | 'country'
  > | null;
  itineraries: Pick<
    Tables<'itineraries'>,
    'id' | 'itinerary_code' | 'trip_name' | 'start_date' | 'end_date' | 'total_days'
  > | null;
};

/**
 * The generated Row is looser than B2BQuotePDF's props — Json pricing table,
 * nullable timestamps and embed fields — so narrow it to the prop shape
 * without changing what gets rendered.
 */
function toPdfQuote(quote: B2BQuoteWithRelations) {
  return {
    ...quote,
    pricing_table: quote.pricing_table as unknown as PriceTable,
    tour_leader_cost: quote.tour_leader_cost ?? 0,
    created_at: quote.created_at ?? '',
    b2b_partners: quote.b2b_partners && {
      company_name: quote.b2b_partners.company_name,
      partner_code: quote.b2b_partners.partner_code,
      contact_name: quote.b2b_partners.contact_name ?? '',
      email: quote.b2b_partners.email ?? '',
      country: quote.b2b_partners.country ?? '',
    },
    itineraries: quote.itineraries && {
      itinerary_code: quote.itineraries.itinerary_code,
      trip_name: quote.itineraries.trip_name ?? '',
      start_date: quote.itineraries.start_date ?? '',
      total_days: quote.itineraries.total_days ?? 0,
    },
  };
}

/**
 * POST /api/quotes/b2b/[id]/generate-pdf
 * Generate PDF for a B2B quote and store it in Supabase storage
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const gate = await gateRole('manage');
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
      .from('b2b_quotes')
      .select(`
        *,
        b2b_partners (
          id,
          company_name,
          partner_code,
          contact_name,
          email,
          country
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
      .eq('id', quoteId)
      .eq('tenant_id', tenantId)
      .single();

    if (quoteError || !quote) {
      return NextResponse.json(
        { success: false, error: msg('Quote not found') },
        { status: 404 }
      );
    }

    // Not a PDF by accident: a quote the engine could not fully price is
    // refused, naming what is missing, unless the caller says allow_incomplete.
    const completeness = quoteCompleteness((quote as { services_snapshot?: unknown }).services_snapshot);
    if (!completeness.complete && !allowsIncomplete(new URL(request.url).searchParams.get('allow_incomplete'))) {
      return NextResponse.json(
        {
          success: false,
          error: `This quote has ${completeness.gaps.length} service(s) with no price: ${describeGaps(completeness.gaps)}. Add the rates, or send it anyway with allow_incomplete=true.`,
          gaps: completeness.gaps,
        },
        { status: 422 }
      );
    }

    const expired = await expiredGate(createAdminClient() as never, tenantId, sentRecord('b2b', quote), { userId: user.id, confirmed: confirmedKeys(new URL(request.url).searchParams.get('confirm_expired')) });
    if (expired) return NextResponse.json(expired.json, { status: expired.status });

    // Generate PDF using React PDF renderer
    const pdfBuffer = await renderToBuffer(
      React.createElement(B2BQuotePDF, { quote: toPdfQuote(quote), company: await loadDocumentIdentity(tenantId) }) as any
    );

    // Generate storage path
    const fileName = `${tenantId}/b2b/${quoteId}.pdf`;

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
      .from('b2b_quotes')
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
 * GET /api/quotes/b2b/[id]/generate-pdf
 * Generate and download PDF for a B2B quote
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const gate = await gateRole('manage');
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
      .from('b2b_quotes')
      .select(`
        *,
        b2b_partners (
          id,
          company_name,
          partner_code,
          contact_name,
          email,
          country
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
      .eq('id', quoteId)
      .eq('tenant_id', tenantId)
      .single();

    if (quoteError || !quote) {
      return NextResponse.json(
        { success: false, error: msg('Quote not found') },
        { status: 404 }
      );
    }

    // The same check as POST: the download was a way round it, and the page
    // calls this one (asking first, and passing allow_incomplete).
    const completeness = quoteCompleteness((quote as { services_snapshot?: unknown }).services_snapshot);
    if (!completeness.complete && !allowsIncomplete(new URL(request.url).searchParams.get('allow_incomplete'))) {
      return NextResponse.json(
        {
          success: false,
          error: `This quote has ${completeness.gaps.length} service(s) with no price: ${describeGaps(completeness.gaps)}. Add the rates, or download it anyway.`,
          gaps: completeness.gaps,
        },
        { status: 422 }
      );
    }

    const expired = await expiredGate(createAdminClient() as never, tenantId, sentRecord('b2b', quote), { userId: user.id, confirmed: confirmedKeys(new URL(request.url).searchParams.get('confirm_expired')) });
    if (expired) return NextResponse.json(expired.json, { status: expired.status });

    // Generate PDF using React PDF renderer
    const pdfBuffer = await renderToBuffer(
      React.createElement(B2BQuotePDF, { quote: toPdfQuote(quote), company: await loadDocumentIdentity(tenantId) }) as any
    );

    // Return PDF as downloadable file
    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="b2b-rate-sheet-${quote.quote_number}.pdf"`,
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
