// ============================================
// GET /api/p/[token]/pdf — "Download PDF" on the customer's plan page
// ============================================
// The plan as it was sent (the snapshot), on the company's letterhead.

import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { loadLiveSend, pdfFileName, renderPlanPdf } from '@/lib/trip-plans/send-server'
import { readSnapshot } from '@/lib/trip-plans/send'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'

export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!checkRateLimit(`plan-pdf:${getClientIdentifier(request)}`, 'heavy').success) {
    return NextResponse.json({ error: 'Too many requests — please try again in a minute.' }, { status: 429 })
  }
  const send = await loadLiveSend(adminDb(), token, new Date())
  const snapshot = send ? readSnapshot(send.snapshot) : null
  if (!send || !snapshot) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const bytes = await renderPlanPdf(snapshot, send.tenant_id, send.created_at.slice(0, 10))
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${pdfFileName(snapshot)}"`,
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
    },
  })
}
