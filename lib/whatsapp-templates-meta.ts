// The Meta side of the follow-up templates (lib/whatsapp-templates.ts):
// server only. A template is looked up by name in the platform's WhatsApp
// account(s) (META_WHATSAPP_BUSINESS_ACCOUNT_ID), in one language — or, for a
// company that connected its own account, in that one only, with its token.

import { graphVersion } from './meta-graph'
import { metaBusinessAccountIds } from './whatsapp-meta-numbers'

/** A company's own WhatsApp account and token (lib/whatsapp-connection.ts). */
export interface OwnMetaAccount {
  wabaId: string
  token: string
}

export interface MetaTemplateInfo {
  name: string
  /** Meta's language code, as the send needs it: "en", "en_US". */
  language: string
  body: string
  /** WhatsApp's verdict, lower case: approved, pending, rejected, paused … */
  approval: string
  category: string | null
  rejectionReason: string | null
}

type FetchLike = (url: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>

/** "en" matches a template in "en" or "en_US"; an exact code wins. */
export function pickLanguage<T extends { language: string }>(rows: T[], language: string): T | null {
  return rows.find(r => r.language === language)
    ?? rows.find(r => r.language.split('_')[0] === language.split('_')[0]) ?? null
}

/** The template by name and language. Throws when Meta is not set up or has no such template. */
export async function fetchMetaTemplate(name: string, language: string, fetchImpl: FetchLike = fetch as unknown as FetchLike, own: OwnMetaAccount | null = null): Promise<MetaTemplateInfo> {
  const token = own ? own.token : process.env.META_WHATSAPP_ACCESS_TOKEN
  const wabas = own ? [own.wabaId] : metaBusinessAccountIds()
  if (!token || wabas.length === 0) throw new Error('Meta is not set up: META_WHATSAPP_ACCESS_TOKEN and META_WHATSAPP_BUSINESS_ACCOUNT_ID are needed.')
  const rows: MetaTemplateInfo[] = []
  for (const waba of wabas) {
    const url = `https://graph.facebook.com/${graphVersion()}/${waba}/message_templates?name=${encodeURIComponent(name)}&fields=name,language,status,category,components,rejected_reason&limit=100`
    const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) })
    const json = (await res.json().catch(() => null)) as { data?: Array<Record<string, unknown>>; error?: { message?: string } } | null
    if (!res.ok) throw new Error(json?.error?.message || `Meta template lookup failed (HTTP ${res.status})`)
    for (const t of json?.data ?? []) {
      if (t.name !== name) continue // Meta's name filter also matches parts of names
      const body = (Array.isArray(t.components) ? t.components : [])
        .find((c: { type?: string }) => String(c?.type).toUpperCase() === 'BODY') as { text?: string } | undefined
      const reason = typeof t.rejected_reason === 'string' && t.rejected_reason !== 'NONE' ? t.rejected_reason : null
      rows.push({
        name, language: String(t.language ?? ''), body: body?.text ?? '',
        approval: String(t.status ?? 'unknown').toLowerCase(),
        category: t.category ? String(t.category) : null, rejectionReason: reason,
      })
    }
  }
  const found = pickLanguage(rows, language)
  if (!found) throw new Error(rows.length ? `Meta has "${name}", but not in this language.` : `Meta has no template named "${name}".`)
  return found
}

/** A template in a WhatsApp account, as the Settings list shows it. */
export interface MetaTemplateRow {
  id: string
  name: string
  language: string
  status: string
  category: string | null
  body: string
  rejectionReason: string | null
}

type PostLike = (url: string, init: { method: 'POST'; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>

function readRow(t: Record<string, unknown>): MetaTemplateRow {
  const body = (Array.isArray(t.components) ? t.components : [])
    .find((c: { type?: string }) => String(c?.type).toUpperCase() === 'BODY') as { text?: string } | undefined
  const reason = typeof t.rejected_reason === 'string' && t.rejected_reason !== 'NONE' ? t.rejected_reason : null
  return {
    id: String(t.id ?? ''),
    name: String(t.name ?? ''),
    language: String(t.language ?? ''),
    status: String(t.status ?? 'unknown').toLowerCase(),
    category: t.category ? String(t.category) : null,
    body: body?.text ?? '',
    rejectionReason: reason,
  }
}

/** The templates in one WhatsApp account, newest Meta gives first. Throws when Meta cannot be asked. `ownToken`: the company's, for its own account. */
export async function listMetaTemplates(wabaId: string, fetchImpl: FetchLike = fetch as unknown as FetchLike, ownToken?: string): Promise<MetaTemplateRow[]> {
  const token = ownToken ?? process.env.META_WHATSAPP_ACCESS_TOKEN
  if (!token) throw new Error('Meta is not set up: META_WHATSAPP_ACCESS_TOKEN is needed.')
  const url = `https://graph.facebook.com/${graphVersion()}/${wabaId}/message_templates?fields=id,name,language,status,category,components,rejected_reason&limit=100`
  const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) })
  const json = (await res.json().catch(() => null)) as { data?: Array<Record<string, unknown>>; error?: { message?: string } } | null
  if (!res.ok) throw new Error(json?.error?.message || `Meta template list failed (HTTP ${res.status})`)
  return (json?.data ?? []).map(readRow)
}

/**
 * Sends a new template to Meta for WhatsApp's approval. Returns its id and
 * status (usually "pending"; a utility template is often approved within
 * minutes). Meta's own reason when it refuses.
 */
export async function createMetaTemplate(
  wabaId: string,
  payload: Record<string, unknown>,
  fetchImpl: PostLike = fetch as unknown as PostLike,
  ownToken?: string,
): Promise<{ ok: true; id: string; status: string; category: string | null } | { ok: false; error: string }> {
  const token = ownToken ?? process.env.META_WHATSAPP_ACCESS_TOKEN
  if (!token) return { ok: false, error: 'Meta is not set up: META_WHATSAPP_ACCESS_TOKEN is needed.' }
  try {
    const res = await fetchImpl(`https://graph.facebook.com/${graphVersion()}/${wabaId}/message_templates`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    })
    const json = (await res.json().catch(() => null)) as { id?: string; status?: string; category?: string; error?: { message?: string; error_user_msg?: string; error_user_title?: string } } | null
    if (!res.ok || !json?.id) {
      const e = json?.error
      return { ok: false, error: e?.error_user_msg || e?.message || `Meta refused the template (HTTP ${res.status})` }
    }
    return { ok: true, id: json.id, status: String(json.status ?? 'pending').toLowerCase(), category: json.category ?? null }
  } catch (error) {
    return { ok: false, error: (error as Error).message }
  }
}
