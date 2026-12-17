// GET /api/approvals?view=waiting|history — the Approvals screen
// (docs/integrations/APPROVAL-QUEUE.md). Read with the person's own client:
// row security gives them their company's queue (migration 487).
//   waiting — proposals waiting for a decision, and supplier requests
//             approved for WhatsApp that still need "Mark sent"; plus reply
//             drafts AI agents left in Copilot (decision 2: shown here too).
//   history — everything decided, newest first.
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleAllows } from '@/lib/api-role-gate'
import { requiredRole } from '@/lib/approvals/decide'

const COLUMNS = 'id, task_id, agent_id, agent_name, kind, target_table, target_id, payload, preview, reason, status, decided_by_name, decided_at, decision_note, edited, edit_diff, executed_at, result, error, expires_at, created_at'

export async function GET(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { supabase, tenant_id, role } = auth
  const view = new URL(request.url).searchParams.get('view') === 'history' ? 'history' : 'waiting'

  const q = supabase.from('action_intents').select(COLUMNS).eq('tenant_id', tenant_id)
  const { data, error } = view === 'waiting'
    ? await q.in('status', ['proposed', 'approved']).order('created_at', { ascending: false }).limit(200)
    : await q.not('status', 'in', '(proposed)').order('updated_at', { ascending: false }).limit(200)
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })

  const rows = (data ?? [])
    // An approved row is still "waiting" only while it waits to be marked sent.
    .filter(r => view === 'history' || r.status === 'proposed' || (r.status === 'approved' && !!(r.result as { whatsapp_url?: string } | null)?.whatsapp_url))
    .map(r => ({ ...r, can_decide: roleAllows(role, requiredRole(r as { kind: string; payload: Record<string, unknown> })) }))

  let drafts: unknown[] = []
  if (view === 'waiting') {
    const { data: d } = await supabase.from('communication_drafts')
      .select('id, thread_id, draft_body, send_channel, agent_name, created_at, communication_threads ( client_name, contact_info, subject )')
      .eq('tenant_id', tenant_id).not('agent_id', 'is', null).eq('status', 'pending')
      .order('created_at', { ascending: false }).limit(50)
    drafts = d ?? []
  }
  return NextResponse.json({ success: true, view, intents: rows, drafts })
}
