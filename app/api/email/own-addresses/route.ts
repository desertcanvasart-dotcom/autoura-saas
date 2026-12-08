import { NextResponse } from 'next/server'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { loadOwnAddresses } from '@/lib/email/own-address'

// GET /api/email/own-addresses
// The company's own email addresses — every connected mailbox, the contact
// email, Settings → Email → Office addresses, the team — so the inbox never
// takes one of them as the customer's (lib/email/customer-sender).
export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ error: auth.error }, { status: auth.status })
  if (!auth.supabase || !auth.tenant_id) return NextResponse.json({ error: 'No active company' }, { status: 403 })
  try {
    // Addresses only, and only this company's: the admin client is for
    // colleagues' mailboxes, which row security hides from each other.
    const own = await loadOwnAddresses(auth.supabase, auth.tenant_id, auth.user, createAdminClient())
    return NextResponse.json({ own })
  } catch (err) {
    console.error('Own addresses error:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Could not read the office addresses' }, { status: 500 })
  }
}
