// POST /api/copilot/drafts/[id]/regenerate — generate a fresh draft for the
// same inbound, optionally with an operator instruction. Reuses our existing
// generateDraftReplies engine (RAG + tone), recording parent_draft_id.
import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { messagesDenied } from '@/lib/api-role-gate'
import { requireAuth } from '@/lib/supabase-server'
import { generateDraftReplies } from '@/lib/copilot-suggest'
import { aiBudgetDenied } from '@/lib/ai-guard'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAuth()
    if (auth.error || !auth.supabase || !auth.tenant_id || !auth.user) {
      return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: auth.status })
    }
    const closed = messagesDenied(auth.role)
    if (closed) return closed
    const { supabase, tenant_id, user } = auth
    const { id } = await params
    const overBudget = await aiBudgetDenied(user.id, tenant_id)
    if (overBudget) return overBudget

    const body = await request.json().catch(() => ({}))
    const instruction: string | null = typeof body.instruction === 'string' && body.instruction.trim() ? body.instruction.trim() : null

    const { data: draft, error: dErr } = await supabase
      .from('communication_drafts')
      .select('id, tenant_id, thread_id')
      .eq('id', id)
      .single()
    if (dErr || !draft || draft.tenant_id !== tenant_id) {
      return NextResponse.json({ success: false, error: msg('Draft not found') }, { status: 404 })
    }

    const { data: thread, error: tErr } = await supabase
      .from('communication_threads')
      .select('channel, whatsapp_conversation_id, email_conversation_id')
      .eq('id', draft.thread_id)
      .single()
    if (tErr || !thread) {
      return NextResponse.json({ success: false, error: msg('Thread not found') }, { status: 404 })
    }

    const channel = thread.channel === 'whatsapp' || thread.channel === 'email' ? thread.channel : null
    if (!channel) {
      return NextResponse.json({ success: false, error: `Unsupported channel: ${thread.channel}` }, { status: 400 })
    }

    const result = await generateDraftReplies({
      supabase,
      tenantId: tenant_id,
      channel,
      whatsappConversationId: thread.whatsapp_conversation_id || undefined,
      unifiedConversationId: thread.email_conversation_id || undefined,
      reviewerUserId: user.id,
      parentDraftId: id,
      instruction,
      count: 1,
    })

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error || msg('Regeneration failed') }, { status: 500 })
    }

    return NextResponse.json({ success: true, drafts: result.drafts || [] })
  } catch (e: any) {
    console.error('copilot draft regenerate error:', e?.message)
    return NextResponse.json({ success: false, error: msg('Internal server error') }, { status: 500 })
  }
}
