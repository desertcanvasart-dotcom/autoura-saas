// POST /api/whatsapp/conversations/[id]/read-photos — before the Parse button
// sends a chat to the Pricing Grid, the customer's photos in it are read, so
// a plan sent as screenshots reaches the parse (lib/whatsapp/read-photo.ts).
// A photo read before is not read again. At most MAX_PHOTOS, newest first.

import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { aiBudgetDenied } from '@/lib/ai-guard'
import { VOICE_ROW_COLS, type VoiceRow } from '@/lib/whatsapp/transcribe'
import { isPhotoMessage, photoRead } from '@/lib/whatsapp/photo-text'
import { readMessagePhoto } from '@/lib/whatsapp/read-photo'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

const MAX_PHOTOS = 12
const AT_ONCE = 3
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

let _admin: ReturnType<typeof createClient> | null = null
function admin() {
  if (!_admin) _admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  return _admin
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { supabase } = auth
  if (!supabase) return NextResponse.json({ success: false, error: 'Authentication failed' }, { status: 401 })
  const { id } = await params
  if (!UUID.test(id)) return NextResponse.json({ success: false, error: 'Conversation not found' }, { status: 404 })

  // The caller's RLS-bound read is the permission check: photos in a chat
  // they cannot see are never fetched or paid for.
  const { data: rows, error } = await supabase
    .from('whatsapp_messages')
    .select(VOICE_ROW_COLS)
    .eq('conversation_id', id)
    .eq('direction', 'inbound')
    .like('media_type', 'image/%')
    .order('created_at', { ascending: false })
    .limit(MAX_PHOTOS)
  if (error) return NextResponse.json({ success: false, error: 'Could not load the photos' }, { status: 500 })
  const photos = ((rows ?? []) as unknown as VoiceRow[]).filter(isPhotoMessage)
  const toRead = photos.filter(p => !photoRead(p.metadata))
  if (toRead.length > 0) {
    const overBudget = await aiBudgetDenied(auth.user!.id, auth.tenant_id)
    if (overBudget) return overBudget
  }

  const read: Record<string, string> = {}
  let failed = 0
  for (let i = 0; i < toRead.length; i += AT_ONCE) {
    const batch = toRead.slice(i, i + AT_ONCE)
    const out = await Promise.all(batch.map(row => readMessagePhoto(admin() as never, row)))
    out.forEach((p, j) => {
      if (p?.status === 'done') read[batch[j].id] = p.text ?? ''
      else failed++
    })
  }
  return NextResponse.json({ success: true, read, failed, total: photos.length })
}
