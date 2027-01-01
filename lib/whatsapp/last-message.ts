// The line under a name in the WhatsApp list: that chat's newest message
// (2026-12-25). The list read whatsapp_conversations.last_message, a column
// that has never existed, so every chat said "No messages yet" until someone
// sent from it. The newest message is read with the list instead of stored:
// idx_whatsapp_messages_conv_sent (migration 431) answers it per chat.

import { msg, type Words } from '@/lib/i18n/core'
import { FILE_TYPES, labelFor } from './attachments'
import { messageWords } from './transcript'

/** A short label for lists and previews: "Voice message", "Photo", … */
export function mediaLabel(mediaType: string | null | undefined): string {
  const t = mediaType || ''
  if (t.startsWith('audio/ogg')) return msg('Voice message')
  if (t.startsWith('image/')) return msg('Photo')
  if (t.startsWith('video/')) return msg('Video')
  // Word, Excel, CSV… by name (lib/whatsapp/attachments).
  return labelFor(t)
}

export interface PreviewMessage {
  message_body?: string | null
  media_type?: string | null
  media_url?: string | null
  media_storage_path?: string | null
  media_filename?: string | null
  metadata?: unknown
}

const MAX = 120

/** One message on one line; '' when there is nothing to say about it. */
export function previewLine(m: PreviewMessage): string {
  const words = messageWords(m).replace(/\s+/g, ' ')
  const type = m.media_type || ''
  let line = words
  if (m.media_storage_path || m.media_url) {
    const icon = type.startsWith('audio/') ? '🎤' : '📎'
    line = `${icon} ${words || m.media_filename || mediaLabel(type)}`
  }
  const chars = [...line]
  return chars.length > MAX ? `${chars.slice(0, MAX).join('')}…` : line
}

const LABELS = new Set(['Attachment', ...Object.values(FILE_TYPES).map(f => f.label)])

/** A list line in the reader's language: only a file's label is ours to translate. */
export function previewIn(line: string, t: Words['t']): string {
  const [, icon, label] = /^(🎤|📎) (.+)$/u.exec(line) ?? []
  return label && LABELS.has(label) ? `${icon} ${t(label)}` : line
}

interface PreviewReader {
  from(table: string): {
    select(columns: string): {
      in(column: string, values: string[]): {
        order(column: string, options: { referencedTable: string; ascending: boolean }): {
          limit(count: number, options: { referencedTable: string }): PromiseLike<{
            data: Array<{ id: string; whatsapp_messages: PreviewMessage[] | null }> | null
            error: { message: string } | null
          }>
        }
      }
    }
  }
}

/**
 * The chats with `last_message` set. Read separately from the list, so a
 * failure here costs the preview line and never the inbox itself.
 */
export async function attachLastMessages<T extends { id: string }>(
  db: unknown,
  rows: T[],
): Promise<Array<T & { last_message: string | null }>> {
  const byId = new Map<string, string>()
  if (rows.length > 0) {
    const { data, error } = await (db as PreviewReader)
      .from('whatsapp_conversations')
      .select('id, whatsapp_messages(message_body, media_type, media_url, media_storage_path, media_filename, metadata)')
      .in('id', rows.map(r => r.id))
      .order('sent_at', { referencedTable: 'whatsapp_messages', ascending: false })
      .limit(1, { referencedTable: 'whatsapp_messages' })
    if (error) console.error('WhatsApp list previews could not be read:', error.message)
    for (const c of data ?? []) {
      const newest = c.whatsapp_messages?.[0]
      // A chat with a message never says "No messages yet".
      if (newest) byId.set(c.id, previewLine(newest) || 'Message')
    }
  }
  return rows.map(r => ({ ...r, last_message: byId.get(r.id) ?? null }))
}
