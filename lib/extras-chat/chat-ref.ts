// Which conversation an extra came from, and the customer's words. Pure: the
// chat screens build one, the API checks it.

export interface ChatRef {
  channel: 'whatsapp' | 'email'
  conversation_id: string | null
  words: string | null
}

export function chatRef(value: unknown): ChatRef | null {
  const v = value as Partial<ChatRef> | null | undefined
  if (!v || typeof v !== 'object' || (v.channel !== 'whatsapp' && v.channel !== 'email')) return null
  return {
    channel: v.channel,
    conversation_id: typeof v.conversation_id === 'string' && v.conversation_id ? v.conversation_id.slice(0, 100) : null,
    words: typeof v.words === 'string' && v.words.trim() ? v.words.trim().slice(0, 300) : null,
  }
}
