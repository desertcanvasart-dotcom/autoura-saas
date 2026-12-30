// GET /api/copilot/threads/[id] — full thread detail for the review panel:
// the inbound message(s), the draft(s), and the client context card.
import { NextRequest, NextResponse } from 'next/server'
import { messagesDenied } from '@/lib/api-role-gate'
import { requireAuth } from '@/lib/supabase-server'
import { buildCopilotContext } from '@/lib/copilot-context'
import type { CopilotThreadSummary, InboxStatus } from '@/app/types/copilot'

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    // The company the person is working in, named on every query below as
    // well as in the row policies (migration 550).
    const auth = await requireAuth()
    if (auth.error || !auth.supabase || !auth.tenant_id) {
      return NextResponse.json({ success: false, error: auth.error || 'Not authenticated' }, { status: auth.status || 401 })
    }
    const closed = messagesDenied(auth.role)
    if (closed) return closed
    const { supabase, tenant_id } = auth

    const { data: thread, error: tErr } = await supabase
      .from('communication_threads')
      .select('*')
      .eq('id', id)
      .eq('tenant_id', tenant_id)
      .single()
    if (tErr || !thread) {
      return NextResponse.json({ success: false, error: 'Thread not found' }, { status: 404 })
    }

    const { data: inbox } = await supabase
      .from('communication_inbox')
      .select('*')
      .eq('thread_id', id)
      .eq('tenant_id', tenant_id)
      .order('received_at', { ascending: true })

    const { data: drafts } = await supabase
      .from('communication_drafts')
      .select('*')
      .eq('thread_id', id)
      .eq('tenant_id', tenant_id)
      .order('created_at', { ascending: false })

    const context = await buildCopilotContext(supabase, (thread as any).client_id)

    const latestInbox = (inbox || [])[inbox && inbox.length ? inbox.length - 1 : 0]
    const pending = (drafts || []).filter((d: any) => d.status === 'pending').length
    const summary: CopilotThreadSummary = {
      id: (thread as any).id,
      channel: (thread as any).channel,
      client_id: (thread as any).client_id,
      client_name: (thread as any).client_name,
      contact_info: (thread as any).contact_info,
      subject: (thread as any).subject,
      status: (thread as any).status,
      urgency: (thread as any).urgency,
      last_message_at: (thread as any).last_message_at,
      last_draft_at: (thread as any).last_draft_at,
      latest_inbox_snippet: latestInbox ? (latestInbox.message_snippet || (latestInbox.message_body || '').slice(0, 140)) : null,
      latest_inbox_status: latestInbox ? (latestInbox.status as InboxStatus) : null,
      pending_draft_count: pending,
    }

    return NextResponse.json({ success: true, thread: summary, inbox: inbox || [], drafts: drafts || [], context })
  } catch (e: any) {
    console.error('copilot thread detail error:', e?.message)
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}
