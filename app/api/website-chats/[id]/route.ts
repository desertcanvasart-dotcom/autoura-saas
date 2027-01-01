import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'

/** Who answers this website chat: { mode: 'ai' } hands it back to the AI, { mode: 'team' } keeps it quiet. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { id } = await params
  const mode = (await request.json().catch(() => null) as { mode?: unknown } | null)?.mode
  if (mode !== 'ai' && mode !== 'team') return NextResponse.json({ success: false, error: msg('Choose who answers.') }, { status: 400 })
  const { data, error } = await createAdminClient().from('website_chats')
    .update({ mode, mode_changed_at: new Date().toISOString(), mode_changed_by: auth.user.id })
    .eq('id', id).eq('tenant_id', auth.tenant_id).select('id').maybeSingle()
  if (error) {
    console.error('[website chat mode]', error.message)
    return NextResponse.json({ success: false, error: msg('Could not change who answers.') }, { status: 500 })
  }
  if (!data) return NextResponse.json({ success: false, error: msg('Chat not found') }, { status: 404 })
  return NextResponse.json({ success: true, mode })
}
