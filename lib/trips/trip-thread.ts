// ============================================
// The trip thread: the traveller's messages to the office, and replies
// ============================================
// One thread per trip (trip_messages, by itinerary), whichever customer page
// the traveller writes from: the itinerary share page or the quote page. The
// caller proves the token; this module reads and writes the thread, mirrors
// it into unified_conversations so it shows where the office already
// watches, and notifies the team. Moved from app/api/share/[token]/messages.

import type { SupabaseClient } from '@supabase/supabase-js'
import { toClientTripMessages, cleanClientText, type ClientTripMessage } from '@/lib/itinerary-share'
import { notifyTripMessage } from '@/lib/trip-message-notify'

const MAX_MESSAGE = 2000
const MAX_NAME = 120
// Store-backed cap behind the in-memory limiters: a chat is chattier than a
// problem report, but 60 traveller messages in an hour is not a chat.
const MAX_MESSAGES_PER_HOUR = 60

/** Several trips when they are versions of one quote (lib/quotes/version-switch): one conversation to the customer. */
export async function readTripThread(supabase: SupabaseClient, itineraryId: string | string[]): Promise<ClientTripMessage[]> {
  const { data: rows } = await supabase
    .from('trip_messages')
    .select('direction, content, sender_name, created_at')
    .in('itinerary_id', [itineraryId].flat())
    .order('created_at', { ascending: false })
    .limit(50)
  return toClientTripMessages((rows ?? []) as Array<Record<string, unknown>>)
}

export type PostResult =
  | { ok: true; message: ClientTripMessage | null }
  | { ok: false; status: number; error: string }

/** Writes an inbound message. Every identity is derived here, never taken from the request. */
export async function postTripMessage(
  supabase: SupabaseClient,
  { tenantId, itineraryId, body }: { tenantId: string; itineraryId: string; body: unknown },
): Promise<PostResult> {
  const { message: rawMessage, name: rawName } = (body ?? {}) as Record<string, unknown>
  const content = cleanClientText(rawMessage, MAX_MESSAGE)
  if (!content) return { ok: false, status: 400, error: 'Please write a message.' }
  const name = cleanClientText(rawName, MAX_NAME)

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { count } = await supabase
    .from('trip_messages')
    .select('id', { count: 'exact', head: true })
    .eq('itinerary_id', itineraryId)
    .eq('direction', 'inbound')
    .gte('created_at', hourAgo)
  if ((count ?? 0) >= MAX_MESSAGES_PER_HOUR) {
    return { ok: false, status: 429, error: 'Too many messages this hour — please contact your operator directly.' }
  }

  const { data: itinerary } = await supabase
    .from('itineraries')
    .select('trip_name, client_id, client_name, client_email')
    .eq('id', itineraryId)
    .maybeSingle()

  // The comms anchor: reuse the thread's conversation, else find the
  // client's by email, else start one. Best-effort — a conversation
  // failure must not lose the message itself.
  let conversationId: string | null = null
  try {
    const { data: prev } = await supabase
      .from('trip_messages')
      .select('unified_conversation_id')
      .eq('itinerary_id', itineraryId)
      .not('unified_conversation_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    conversationId = (prev?.unified_conversation_id as string | null) ?? null

    const findByEmail = async () => {
      if (!itinerary?.client_email) return null
      // limit(1)+order, not bare maybeSingle: sync paths don't guarantee a
      // single row per email, and a multi-row result must pick the oldest
      // conversation, not silently behave as "none found".
      const { data: existing } = await supabase
        .from('unified_conversations')
        .select('id')
        .eq('tenant_id', tenantId)
        .eq('contact_email', itinerary.client_email)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle()
      return existing?.id ?? null
    }
    if (!conversationId) conversationId = await findByEmail()
    if (!conversationId) {
      const { data: created, error: convErr } = await supabase
        .from('unified_conversations')
        .insert({
          tenant_id: tenantId,
          client_id: itinerary?.client_id ?? null,
          contact_name: itinerary?.client_name ?? name ?? itinerary?.trip_name ?? 'Traveller',
          contact_email: itinerary?.client_email ?? null,
        })
        .select('id')
        .single()
      conversationId = created?.id ?? null
      // Lost the UNIQUE(tenant_id, contact_email) race (e.g. a concurrent
      // email sync created the conversation between our lookup and insert):
      // the row now exists — take it rather than orphaning the message.
      if (!conversationId && convErr?.code === '23505') {
        conversationId = await findByEmail()
      }
      if (!conversationId && convErr) {
        console.error('[trip thread] conversation create failed:', convErr.message)
      }
    }
  } catch (err) {
    console.error('[trip thread] conversation link failed:', err)
  }

  const { data: inserted, error: insErr } = await supabase
    .from('trip_messages')
    .insert({
      tenant_id: tenantId,
      itinerary_id: itineraryId,
      unified_conversation_id: conversationId,
      direction: 'inbound',
      content,
      sender_name: name ?? itinerary?.client_name ?? null,
    })
    .select('id, direction, content, sender_name, created_at')
    .single()
  if (insErr) {
    console.error('[trip thread] insert failed:', insErr.message)
    return { ok: false, status: 500, error: 'Could not send — please try again.' }
  }

  // Conversation counters/preview: recomputed from source by the DB
  // trigger on trip_messages (mig 292) — the same rail whatsapp and email
  // ride. No app-side increments (the total_bookings_count lesson).

  // Outcome-recorded notify (P5): push first, email fallback, and the
  // message row's notify_outcome says what actually happened — silence is
  // diagnosable. Still fire-and-forget: the traveller's send never waits.
  void notifyTripMessage({
    tenantId: tenantId,
    itineraryId: itineraryId,
    messageId: (inserted as { id: string }).id,
    senderName: name ?? itinerary?.client_name ?? 'Traveller',
    tripName: itinerary?.trip_name ?? 'trip message',
    content,
    appUrl: process.env.NEXT_PUBLIC_APP_URL,
  })


  return { ok: true, message: toClientTripMessages([inserted as Record<string, unknown>])[0] ?? null }
}
