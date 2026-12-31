// ============================================
// Read a customer's WhatsApp photo, once (2026-12-09)
// ============================================
// Server only, service role. The image comes from wherever the message's file
// lives (our bucket, or our own Twilio account: fetchMessageAudio reads any
// media), goes to Claude's vision, and its words are kept on the message
// (lib/whatsapp/photo-text.ts) so the next Parse costs nothing.

import { billTo } from '@/lib/ai/usage'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createMessageWithRetry, replyText } from '@/lib/ai/anthropic-client'
import { CLAUDE_MODEL } from '@/lib/ai/models'
import { fetchMessageAudio, type VoiceRow } from './transcribe'
import { isPhotoMessage, photoTextOf, withPhotoText, type PhotoText } from './photo-text'

/** Claude's limit for one image. */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

const PROMPT = `A travel customer sent this picture in a WhatsApp chat with a tour operator in Egypt.
Write down everything in it that matters for planning or pricing their trip: places and sights, days and dates, times, hotels, restaurants, activities, numbers of people, prices, flight details. Keep the order and the day it belongs to. Copy names as written.
If it is a screenshot of a programme or an itinerary, write its text out in full.
If nothing in it is about the trip (a selfie, a meme), answer only: Not about the trip.
Answer in plain lines, no introduction.`

export async function describeImage(bytes: Uint8Array, mediaType: string): Promise<string> {
  const type = mediaType.split(';')[0].trim().toLowerCase().replace('image/jpg', 'image/jpeg') as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'
  const res = await createMessageWithRetry({
    model: CLAUDE_MODEL,
    max_tokens: 2000,
    output_config: { effort: 'low' },
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: type, data: Buffer.from(bytes).toString('base64') } },
        { type: 'text', text: PROMPT },
      ],
    }],
  })
  return replyText(res).trim().slice(0, 4000)
}

/** The photo's words: kept from before, else read now and kept. */
export async function readMessagePhoto(admin: SupabaseClient, row: VoiceRow): Promise<PhotoText | null> {
  if (!isPhotoMessage(row)) return null
  const kept = photoTextOf(row.metadata)
  if (kept?.status === 'done') return kept
  let photo: PhotoText
  try {
    const bytes = await fetchMessageAudio(admin, row)
    if (bytes.byteLength > MAX_IMAGE_BYTES) throw new Error('The photo is too large to read (over 5 MB).')
    const text = await billTo(row.tenant_id, 'WhatsApp photos', () => describeImage(bytes, row.media_type || 'image/jpeg'))
    photo = /^not about the trip\.?$/i.test(text) ? { status: 'done', text: '', at: new Date().toISOString() } : { status: 'done', text, at: new Date().toISOString() }
  } catch (err) {
    console.error('reading a WhatsApp photo failed:', err instanceof Error ? err.message : err)
    photo = { status: 'failed', error: (err instanceof Error ? err.message : 'failed').slice(0, 200), at: new Date().toISOString() }
  }
  const { error } = await admin.from('whatsapp_messages').update({ metadata: withPhotoText(row.metadata, photo) } as never).eq('id', row.id).eq('tenant_id', row.tenant_id)
  if (error) console.error('keeping a WhatsApp photo reading failed:', error.message)
  return photo
}
