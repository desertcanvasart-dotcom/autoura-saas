import { msg } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'

// GET → the company's WhatsApp messages of this month and the five before, by
// month and category (migration 557). Read as the person: only their company's.
export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { supabase, tenant_id } = auth
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })
  const now = new Date()
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)).toISOString().slice(0, 10)
  const { data, error } = await supabase.rpc('whatsapp_usage_by_month', { p_tenant_id: tenant_id, p_from: from })
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  return NextResponse.json({ success: true, data: { rows: data ?? [] } })
}
