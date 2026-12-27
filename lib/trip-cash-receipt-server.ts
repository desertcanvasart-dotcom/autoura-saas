// ============================================
// Trip cash, stage C: read a receipt photo sent on WhatsApp
// ============================================
// Server only, service role. Called after an inbound WhatsApp photo is
// stored (app/api/whatsapp/webhook). When the sender carries cash on one
// trip running now, Claude reads the photo; a receipt with a clear total in
// a currency they carry becomes a payment that waits for the office, with
// the photo as its receipt. Nothing is sent to anyone.

import { billTo } from '@/lib/ai/usage'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createMessageWithRetry, replyText } from '@/lib/ai/anthropic-client'
import { CLAUDE_MODEL } from '@/lib/ai/models'
import { fetchMessageAudio, type VoiceRow } from '@/lib/whatsapp/transcribe'
import { isPhotoMessage } from '@/lib/whatsapp/photo-text'
import { addSpend, bookingOf, floatOf } from './trip-cash-server'
import { RECEIPT_PROMPT, cashForSender, parseReading, paymentFrom, type CashOnTrip } from './trip-cash-receipt'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024

async function readReceipt(bytes: Uint8Array, mediaType: string): Promise<string> {
  const type = mediaType.split(';')[0].trim().toLowerCase().replace('image/jpg', 'image/jpeg') as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'
  const res = await createMessageWithRetry({
    model: CLAUDE_MODEL,
    max_tokens: 600,
    output_config: { effort: 'low' },
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: type, data: Buffer.from(bytes).toString('base64') } },
        { type: 'text', text: RECEIPT_PROMPT },
      ],
    }],
  })
  return replyText(res)
}

/** The open cash of everyone whose number is saved, on trips not cancelled. */
async function cashWithPhones(admin: SupabaseClient, tenantId: string): Promise<CashOnTrip[]> {
  const { data, error } = await admin.from('trip_cash_floats')
    .select('id, booking_id, holder_name, holder_phone, currency, settled_at, bookings!inner ( start_date, end_date, status )')
    .eq('tenant_id', tenantId).is('settled_at', null).not('holder_phone', 'is', null).neq('bookings.status', 'cancelled').limit(1000)
  if (error) throw new Error(`could not read the cash: ${error.message}`)
  type Row = { id: string; booking_id: string; holder_name: string; holder_phone: string | null; currency: string; settled_at: string | null; bookings: { start_date: string | null; end_date: string | null } | null }
  return ((data ?? []) as unknown as Row[]).map(r => ({
    floatId: r.id, bookingId: r.booking_id, holderName: r.holder_name, currency: r.currency, phone: r.holder_phone,
    start: r.bookings?.start_date ?? null, end: r.bookings?.end_date ?? null, settled: !!r.settled_at,
  }))
}

export type ReceiptOutcome = { made: true; spendId: string } | { made: false; why: string }

export async function readCashReceiptPhoto(admin: SupabaseClient, row: VoiceRow, sender: string, today: string): Promise<ReceiptOutcome> {
  if (row.direction !== 'inbound' || !isPhotoMessage(row)) return { made: false, why: 'not a photo' }
  const cash = cashForSender(await cashWithPhones(admin, row.tenant_id), sender, today)
  if (!cash) return { made: false, why: 'not someone carrying cash on one trip now' }
  // A message delivered twice is read once.
  const { data: seen } = await admin.from('trip_cash_spends').select('id').eq('tenant_id', row.tenant_id).eq('whatsapp_message_id', row.id).maybeSingle()
  if (seen) return { made: false, why: 'already read' }

  const bytes = await fetchMessageAudio(admin, row)
  if (bytes.byteLength > MAX_IMAGE_BYTES) return { made: false, why: 'photo over 5 MB' }
  const mediaType = (row.media_type || 'image/jpeg').split(';')[0].trim()
  const pay = paymentFrom(parseReading(await billTo(row.tenant_id, 'Receipt photos', () => readReceipt(bytes, mediaType))), cash, today)
  if ('skip' in pay) return { made: false, why: pay.skip }

  const f = await floatOf(admin, row.tenant_id, pay.floatId)
  const booking = f ? await bookingOf(admin, row.tenant_id, f.booking_id) : null
  if (!f || !booking) return { made: false, why: 'the cash is gone' }
  const ext = mediaType.split('/')[1] || 'jpg'
  const file = new File([new Uint8Array(bytes)], `whatsapp-receipt.${ext}`, { type: mediaType })
  try {
    const r = await addSpend(admin, row.tenant_id, f, booking, { description: pay.description, amount: pay.amount, spentOn: pay.spentOn, serviceId: null, file }, { via: 'whatsapp', messageId: row.id })
    return r.ok ? { made: true, spendId: String(r.row.id) } : { made: false, why: r.error }
  } catch (e) {
    // Read twice at the same moment: the one-per-message index keeps one.
    if (e instanceof Error && /trip_cash_spends_one_per_message|duplicate key/i.test(e.message)) return { made: false, why: 'already read' }
    throw e
  }
}
