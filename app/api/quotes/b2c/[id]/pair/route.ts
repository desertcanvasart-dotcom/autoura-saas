import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { loadQuotePair } from '@/lib/quotes/quote-pair'

/**
 * GET /api/quotes/b2c/[id]/pair — the quote with hotels and its version
 * without them, from either one. Any member may read it; row security limits
 * it to the company.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, tenant_id } = await requireAuth()
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: 'Authentication failed' }, { status: 401 })
  try {
    const pair = await loadQuotePair(supabase as never, tenant_id, id)
    if (!pair) return NextResponse.json({ success: false, error: 'Quote not found' }, { status: 404 })
    return NextResponse.json({ success: true, pair })
  } catch (error) {
    console.error('Quote pair error:', error)
    return NextResponse.json({ success: false, error: 'Could not read the two versions of this quote' }, { status: 500 })
  }
}
