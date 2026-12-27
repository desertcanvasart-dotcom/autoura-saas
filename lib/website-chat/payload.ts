// ============================================
// What a company's website sends about a chat
// ============================================
// POST /api/webhooks/website-chat (docs/integrations/WEBSITE-CHAT.md).

import { cleanClientText } from '@/lib/itinerary-share'

export const MAX_MESSAGES = 300
const MAX_TEXT = 8_000

export interface SiteMessage { id: string; author: 'visitor' | 'ai'; content: string; at: string }

export interface SiteChat {
  conversationId: string
  brand: string | null
  name: string | null
  email: string | null
  /** As they typed it. */
  phone: string | null
  language: 'en' | 'es'
  messages: SiteMessage[]
  /** The chat is on their screen now. */
  present: boolean
  /** They asked for a person. */
  wantsPerson: boolean
  /** The team's answers the website now has. */
  received: string[]
  /** They deleted their conversation. */
  deleted: boolean
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/
const text = cleanClientText

/** The phone number they typed, when it can be one; with a "+" when they gave the country. */
export function visitorPhone(v: unknown): string | null {
  const typed = text(v, 60)
  if (!typed) return null
  const digits = typed.replace(/\D/g, '')
  if (/^\s*\+/.test(typed)) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null
  if (digits.startsWith('00')) return digits.length >= 10 && digits.length <= 17 ? `+${digits.slice(2)}` : null
  return digits.length >= 8 && digits.length <= 15 ? digits : null
}

export function readSiteChat(body: unknown, now = new Date()): { ok: true; chat: SiteChat } | { ok: false; error: string } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const conversationId = text(b.conversation_id, 101)
  if (!conversationId || conversationId.length > 100) return { ok: false, error: 'conversation_id is required (at most 100 characters).' }
  const visitor = (b.visitor && typeof b.visitor === 'object' ? b.visitor : {}) as Record<string, unknown>
  if (b.messages !== undefined && !Array.isArray(b.messages)) return { ok: false, error: 'messages must be a list.' }
  const messages: SiteMessage[] = []
  for (const raw of ((b.messages ?? []) as unknown[]).slice(-MAX_MESSAGES)) {
    const m = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    const id = text(m.id, 100)
    const author = m.role === 'user' ? 'visitor' as const : m.role === 'assistant' ? 'ai' as const : null
    if (!id || !author) return { ok: false, error: 'Each message needs an id and a role (user or assistant).' }
    const content = text(m.content, MAX_TEXT)
    if (!content) continue
    const said = Date.parse(String(m.created_at ?? ''))
    // The website's clock never puts a message in our future.
    messages.push({ id, author, content, at: new Date(Number.isFinite(said) ? Math.min(said, now.getTime()) : now.getTime()).toISOString() })
  }
  const email = text(visitor.email, 254)?.toLowerCase() ?? null
  return { ok: true, chat: {
    conversationId, messages,
    brand: text(b.brand, 64),
    name: text(visitor.name, 120),
    email: email && EMAIL.test(email) ? email : null,
    phone: visitorPhone(visitor.phone),
    language: visitor.language === 'es' ? 'es' : 'en',
    present: b.present === true,
    wantsPerson: b.wants_person === true,
    received: (Array.isArray(b.received) ? b.received : []).filter((v): v is string => typeof v === 'string' && UUID.test(v)).slice(0, 100),
    deleted: b.deleted === true,
  } }
}

/** Nothing from the page for this long: they have left (as claim_away_replies, migration 565). */
export const AWAY_AFTER_MS = 45_000
export const isHere = (lastSeenAt: string | null | undefined, now = Date.now()): boolean =>
  !!lastSeenAt && now - Date.parse(lastSeenAt) < AWAY_AFTER_MS
