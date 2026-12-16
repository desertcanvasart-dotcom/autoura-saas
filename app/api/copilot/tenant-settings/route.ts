// ============================================
// GET   /api/copilot/tenant-settings — read tenant copilot flags (admin only)
// PATCH /api/copilot/tenant-settings — update flags (admin only)
// ============================================

import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { MAX_TENANT_SYSTEM_PROMPT_CHARS } from '@/lib/copilot-suggest'
import { groupToursUrl, MAX_GROUP_TOURS_MESSAGE_CHARS } from '@/lib/group-tours/reply'

const COLUMNS = 'copilot_pregenerate_enabled, whatsapp_ai_enabled, copilot_system_prompt, group_tours_reply_enabled, group_tours_url, group_tours_message'

interface FeatureRow {
  copilot_pregenerate_enabled: boolean | null
  whatsapp_ai_enabled: boolean | null
  copilot_system_prompt: string | null
  group_tours_reply_enabled: boolean | null
  group_tours_url: string | null
  group_tours_message: string | null
}

/** The settings as the page shows them. */
function shown(row: FeatureRow | null) {
  return {
    copilot_pregenerate_enabled: !!row?.copilot_pregenerate_enabled,
    whatsapp_ai_enabled: !!row?.whatsapp_ai_enabled,
    copilot_system_prompt: row?.copilot_system_prompt ?? '',
    group_tours_reply_enabled: !!row?.group_tours_reply_enabled,
    group_tours_url: row?.group_tours_url ?? '',
    group_tours_message: row?.group_tours_message ?? '',
  }
}

export async function GET() {
  const auth = await requireAuth()
  if (auth.error || !auth.supabase || !auth.tenant_id) {
    return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: auth.status })
  }
  const { supabase, tenant_id, role } = auth

  const { data, error } = await supabase
    .from('tenant_features')
    .select(COLUMNS)
    .eq('tenant_id', tenant_id)
    .single()

  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })

  return NextResponse.json({
    success: true,
    role,
    features: shown(data),
  })
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error || !auth.supabase || !auth.tenant_id) {
    return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: auth.status })
  }
  const { supabase, tenant_id, role } = auth

  if (!['owner', 'admin'].includes(role || '')) {
    return NextResponse.json({ success: false, error: 'Only admins can change copilot settings' }, { status: 403 })
  }

  const body = await request.json().catch(() => ({}))
  const patch: Record<string, any> = {}
  if (typeof body.copilot_pregenerate_enabled === 'boolean') patch.copilot_pregenerate_enabled = body.copilot_pregenerate_enabled
  if (typeof body.whatsapp_ai_enabled === 'boolean') patch.whatsapp_ai_enabled = body.whatsapp_ai_enabled
  // The company's own email-copilot prompt (migration 474). Blank = the built-in prompt.
  if (typeof body.copilot_system_prompt === 'string') {
    if (body.copilot_system_prompt.length > MAX_TENANT_SYSTEM_PROMPT_CHARS) {
      return NextResponse.json({ success: false, error: `The system prompt is too long (over ${MAX_TENANT_SYSTEM_PROMPT_CHARS.toLocaleString('en-US')} characters)` }, { status: 400 })
    }
    patch.copilot_system_prompt = body.copilot_system_prompt.trim() ? body.copilot_system_prompt : null
  }

  // The group-tours answer (migration 532): sent unreviewed, so it needs a
  // website that works as a link before it can be on.
  if (typeof body.group_tours_url === 'string') {
    const url = groupToursUrl(body.group_tours_url)
    if (body.group_tours_url.trim() && !url) {
      return NextResponse.json({ success: false, error: 'Enter the group tours website as a web address, like https://example.com' }, { status: 400 })
    }
    patch.group_tours_url = url
  }
  if (typeof body.group_tours_message === 'string') {
    if (body.group_tours_message.length > MAX_GROUP_TOURS_MESSAGE_CHARS) {
      return NextResponse.json({ success: false, error: `The group tours message is too long (over ${MAX_GROUP_TOURS_MESSAGE_CHARS.toLocaleString('en-US')} characters)` }, { status: 400 })
    }
    patch.group_tours_message = body.group_tours_message.trim() || null
  }
  if (typeof body.group_tours_reply_enabled === 'boolean') patch.group_tours_reply_enabled = body.group_tours_reply_enabled

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ success: false, error: 'Nothing to update' }, { status: 400 })
  }
  // The same platform checks as WhatsApp settings: switched on here without
  // them, the switch showed On while the webhook ignored it.
  if (patch.whatsapp_ai_enabled === true && (!process.env.ANTHROPIC_API_KEY || process.env.WHATSAPP_AI_ENABLED !== 'true')) {
    return NextResponse.json({ success: false, error: 'WhatsApp auto-reply is not available on this platform yet — contact Autoura support' }, { status: 400 })
  }

  if (patch.group_tours_reply_enabled === true || patch.group_tours_url === null) {
    const { data: current } = await supabase
      .from('tenant_features').select('group_tours_reply_enabled, group_tours_url').eq('tenant_id', tenant_id).maybeSingle()
    const on = patch.group_tours_reply_enabled ?? current?.group_tours_reply_enabled
    const url = patch.group_tours_url === undefined ? current?.group_tours_url : patch.group_tours_url
    if (on && !url) {
      return NextResponse.json({ success: false, error: 'Add the group tours website first: the answer sends customers there' }, { status: 400 })
    }
  }

  const { data, error } = await supabase
    .from('tenant_features')
    .update(patch)
    .eq('tenant_id', tenant_id)
    .select(COLUMNS)
    .single()

  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  return NextResponse.json({ success: true, features: shown(data) })
}
