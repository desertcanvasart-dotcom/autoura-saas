// The Meta side of the follow-up templates (lib/whatsapp-templates.ts):
// server only. A template is looked up by name in the platform's WhatsApp
// account(s) (META_WHATSAPP_BUSINESS_ACCOUNT_ID), in one language.

import { metaBusinessAccountIds } from './whatsapp-meta-numbers'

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

const graphVersion = () => process.env.META_GRAPH_API_VERSION || 'v21.0'

/** "en" matches a template in "en" or "en_US"; an exact code wins. */
export function pickLanguage<T extends { language: string }>(rows: T[], language: string): T | null {
  return rows.find(r => r.language === language)
    ?? rows.find(r => r.language.split('_')[0] === language.split('_')[0]) ?? null
}

/** The template by name and language. Throws when Meta is not set up or has no such template. */
export async function fetchMetaTemplate(name: string, language: string, fetchImpl: FetchLike = fetch as unknown as FetchLike): Promise<MetaTemplateInfo> {
  const token = process.env.META_WHATSAPP_ACCESS_TOKEN
  const wabas = metaBusinessAccountIds()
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
