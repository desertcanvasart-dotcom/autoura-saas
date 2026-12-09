// What a customer's WhatsApp PHOTO says (2026-12-09). The Parse button sent a
// chat to the Pricing Grid as text only: a photo became "[Photo]", so a plan
// the customer sent as screenshots never reached the parse (ITN-S-2026-9303:
// "this is what we would like to do on saturday" + three photos). A photo is
// now read once and its words kept in whatsapp_messages.metadata:
//   { photo_text: { status: 'done' | 'failed', text?, at?, error? } }
// Pure: the inbox, the route and the tests share it.

export interface PhotoText {
  status: 'done' | 'failed'
  text?: string
  at?: string
  error?: string
}

/** Image types the reader can take. */
export const READABLE_IMAGE = /^image\/(jpe?g|png|gif|webp)\b/i

/** Is this a photo that can be read? */
export function isPhotoMessage(m: { media_type?: string | null; media_url?: string | null; media_storage_path?: string | null }): boolean {
  return READABLE_IMAGE.test(m.media_type || '') && Boolean(m.media_url || m.media_storage_path)
}

export function photoTextOf(metadata: unknown): PhotoText | null {
  if (!metadata || typeof metadata !== 'object') return null
  const p = (metadata as { photo_text?: unknown }).photo_text
  if (!p || typeof p !== 'object') return null
  const status = (p as { status?: unknown }).status
  return status === 'done' || status === 'failed' ? (p as PhotoText) : null
}

/** metadata with the photo's words set, keeping whatever else it held. */
export function withPhotoText(metadata: unknown, photo: PhotoText): Record<string, unknown> {
  const base = metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? { ...(metadata as Record<string, unknown>) } : {}
  return { ...base, photo_text: photo }
}

/** A photo in a chat sent to the parse: "[Photo: what it says]", or "[Photo]" when it says nothing. */
export function photoLine(metadata: unknown, label = 'Photo'): string {
  const p = photoTextOf(metadata)
  const text = p?.status === 'done' ? (p.text ?? '').replace(/\s+/g, ' ').trim() : ''
  return text ? `[${label}: ${text}]` : `[${label}]`
}

/** Has this photo been read already? A failed reading is tried again. */
export const photoRead = (metadata: unknown): boolean => photoTextOf(metadata)?.status === 'done'
