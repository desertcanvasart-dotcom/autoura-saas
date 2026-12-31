import { NextRequest, NextResponse } from 'next/server'
import Papa from 'papaparse'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { clientFullName } from '@/lib/clients/client-fields'
import { planUpload, readUpload, type ExistingClient } from '@/lib/past-clients'
import { cairoToday } from '@/lib/past-clients-server'
import { msg } from '@/lib/i18n/core'

// ============================================
// POST /api/clients/past/upload — clients from before Autoura
// ============================================
// docs/plans/PAST-CLIENT-AGENT.md, stage A. Body { csv, apply }.
//   apply false (default): what the sheet would add and fill in, and the rows
//                          it cannot read; nothing is written.
//   apply true:            the same, written. Somebody already in Autoura
//                          (same email or phone) is not added again: only
//                          their last trip date (when newer) and note are set.
// Nothing is sent to anybody.

export const dynamic = 'force-dynamic'
const MAX_CSV = 2_000_000
const MAX_ROWS = 5000

export async function POST(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { tenant_id } = auth
  if (!tenant_id) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied

  const body = await request.json().catch(() => ({})) as { csv?: unknown; apply?: unknown }
  const csv = typeof body.csv === 'string' ? body.csv : ''
  if (!csv.trim()) return NextResponse.json({ success: false, error: msg('The file is empty.') }, { status: 400 })
  if (csv.length > MAX_CSV) return NextResponse.json({ success: false, error: msg('The file is too large.') }, { status: 400 })
  const parsed = Papa.parse<Record<string, string>>(csv.replace(/^\uFEFF/, ''), { header: true, skipEmptyLines: 'greedy' })
  if (parsed.data.length > MAX_ROWS) return NextResponse.json({ success: false, error: `At most ${MAX_ROWS} rows at a time.` }, { status: 400 })

  const db = adminDb()
  const sheet = readUpload(parsed.data, cairoToday())
  const existing = await fetchAllPages<ExistingClient>((a, b) => db.from('clients').select('id, email, phone, whatsapp, last_trip_ended_on').eq('tenant_id', tenant_id).range(a, b))
  if (existing.error) return NextResponse.json({ success: false, error: msg('Could not read your clients') }, { status: 500 })
  const plan = planUpload(sheet.rows, existing.data)
  const summary = { add: plan.add.length, update: plan.update.length, same: plan.same, problems: sheet.problems }
  if (body.apply !== true) return NextResponse.json({ success: true, data: { ...summary, applied: false } })

  const now = new Date().toISOString()
  if (plan.add.length) {
    const rows = plan.add.map(r => ({
      tenant_id,
      first_name: r.first_name, last_name: r.last_name,
      full_name: clientFullName(r.first_name, r.last_name ?? ''),
      email: r.email, phone: r.phone, country: r.country, preferred_language: r.language,
      last_trip_ended_on: r.last_trip_ended_on, last_trip_note: r.last_trip_note,
      status: 'active', client_type: 'individual', client_source: 'other', lead_source: 'other', vip_status: false,
    }))
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await db.from('clients').insert(rows.slice(i, i + 200))
      if (error) return NextResponse.json({ success: false, error: `Stopped after ${i} new clients: ${error.message}` }, { status: 500 })
    }
  }
  for (const u of plan.update) {
    const { error } = await db.from('clients').update({ last_trip_ended_on: u.row.last_trip_ended_on, last_trip_note: u.row.last_trip_note, updated_at: now })
      .eq('id', u.id).eq('tenant_id', tenant_id)
    if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
  return NextResponse.json({ success: true, data: { ...summary, applied: true } })
}
