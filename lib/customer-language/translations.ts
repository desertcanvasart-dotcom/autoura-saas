// ============================================
// The quote's sentences in the customer's language: drafted, checked, approved
// ============================================
// docs/plans/CUSTOMER-LANGUAGE.md, stage A. Each English sentence a customer
// reads is translated once per company and language (migration 522), keyed by
// its hash: an edited sentence is a new key, so a translation never shows for
// text it was not made from, and an unchanged sentence is not paid for twice.
//
//   draft    — the AI's translation, passed the fact check (./check.ts)
//   failed_check — it changed a number, a price or a date twice; a person fixes it
//   approved — the sender read it (D2); only these are ever shown
//
// A quote goes out in the language only when every sentence it shows is
// approved (D4); until then the customer gets English.

import type { SupabaseClient } from '@supabase/supabase-js'
import { checkCustomerTranslation } from './check'
import { LANGUAGE_INFO, type TranslatedLanguage } from './languages'
import { normalizeSource, sourceHash } from './source-hash'
import type { ModelCall } from '@/lib/publish/engine/engine'

export type TranslationStatus = 'missing' | 'draft' | 'failed_check' | 'approved'

export interface TranslationItem {
  source: string
  text: string | null
  status: TranslationStatus
  problem: string | null
}

interface Row { source_hash: string; text: string; status: Exclude<TranslationStatus, 'missing'>; problem: string | null }

const BATCH = 30
const MAX_ATTEMPTS = 2

/** The company's rows for these sentences. */
async function rowsFor(db: SupabaseClient, tenantId: string, language: TranslatedLanguage, sources: readonly string[]): Promise<Map<string, Row>> {
  const hashes = [...new Set(sources.map(sourceHash))]
  const out = new Map<string, Row>()
  for (let i = 0; i < hashes.length; i += 200) {
    const { data, error } = await db.from('customer_translations')
      .select('source_hash, text, status, problem')
      .eq('tenant_id', tenantId).eq('language', language).in('source_hash', hashes.slice(i, i + 200))
    if (error) throw new Error(`Could not read the translations: ${error.message}`)
    for (const r of (data ?? []) as Row[]) out.set(r.source_hash, r)
  }
  return out
}

/** Where each sentence stands, in the order given. */
export async function translationItems(db: SupabaseClient, tenantId: string, language: TranslatedLanguage, sources: readonly string[]): Promise<TranslationItem[]> {
  const rows = await rowsFor(db, tenantId, language, sources)
  return sources.map(source => {
    const r = rows.get(sourceHash(source))
    return r ? { source, text: r.text, status: r.status, problem: r.problem } : { source, text: null, status: 'missing', problem: null }
  })
}

export const allApproved = (items: readonly TranslationItem[]) => items.every(i => i.status === 'approved')

/** The approved translations, as the PDF and the page read them: a sentence without one stays as written. */
export async function approvedTranslator(db: SupabaseClient, tenantId: string, language: TranslatedLanguage, sources: readonly string[]): Promise<{ ready: boolean; tx: (s: string | null | undefined) => string }> {
  const items = await translationItems(db, tenantId, language, sources)
  return { ready: allApproved(items), tx: translatorFrom(items) }
}

export function translatorFrom(items: readonly TranslationItem[]): (s: string | null | undefined) => string {
  const map = new Map(items.filter(i => i.status === 'approved' && i.text).map(i => [normalizeSource(i.source), i.text!]))
  return s => {
    const v = (s ?? '').trim()
    return map.get(normalizeSource(v)) ?? v
  }
}

// ---------- drafting ----------

export const CUSTOMER_TRANSLATION_PROMPT = `You translate what a travel agency's customer reads in their quote: the trip's name, the days, the story of the trip, notes from the agency, and short lines about the price.

Translate faithfully, in a warm and natural style for a traveller. Each translation must state exactly what its original states: keep every number as written, every price and currency, every date, month and weekday; add nothing and leave nothing out. Do not improve, embellish or explain.

Names of hotels, ships, restaurants and companies stay exactly as written. Places and monuments: use the name travellers know in the target language where one is established, otherwise keep the name as written. Short labels stay short.`

// No minimum/maximum on "n": structured output refuses number limits (the
// whole request fails). draftBatch checks each number's range itself.
const TRANSLATION_SCHEMA: Record<string, unknown> = {
  type: 'object', additionalProperties: false, required: ['items'],
  properties: { items: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['n', 'text'],
    properties: { n: { type: 'integer' }, text: { type: 'string' } },
  } } },
}

/** The variety the fixed wording is written in, so the trip's text matches it. */
const TRANSLATE_INTO: Partial<Record<TranslatedLanguage, string>> = {
  es: 'European Spanish (Spain), addressing the traveller as "usted"',
  pt: 'Brazilian Portuguese, addressing the traveller as "você"',
  nl: 'Dutch, addressing the traveller as "u"',
  ru: 'Russian, addressing the traveller formally as "Вы"',
  zh: 'Simplified Chinese (mainland China), addressing the traveller politely as "您"',
  ko: 'Korean in the polite formal style (합니다체), addressing the traveller as "고객님"',
}

function promptFor(language: TranslatedLanguage, sources: readonly string[], avoid: readonly string[]): string {
  return [
    `Translate into ${TRANSLATE_INTO[language] ?? LANGUAGE_INFO[language].name}.`,
    avoid.length ? `Words and phrases this agency avoids: ${avoid.join('; ')}.` : '',
    `Give one item for each numbered text, with its number "n":`,
    sources.map((s, i) => `${i + 1}. ${s}`).join('\n'),
  ].filter(Boolean).join('\n\n')
}

/** One batch: translated, checked, asked again once for what failed or was left out. */
export async function draftBatch(language: TranslatedLanguage, sources: readonly string[], callModel: ModelCall, avoid: readonly string[] = []): Promise<Array<{ source: string; text: string | null; problem: string | null }>> {
  const result = new Map<number, { text: string; problem: string | null }>()
  const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: promptFor(language, sources, avoid) }]
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const reply = await callModel({ system: CUSTOMER_TRANSLATION_PROMPT, messages, schema: TRANSLATION_SCHEMA })
    if (!reply.text) break
    let json: unknown
    try { json = JSON.parse(reply.text) } catch { break }
    const items = Array.isArray((json as { items?: unknown })?.items) ? (json as { items: Array<{ n?: unknown; text?: unknown }> }).items : []
    for (const it of items) {
      const n = Number(it.n)
      const text = typeof it.text === 'string' ? it.text.trim().slice(0, 6000) : ''
      if (!Number.isInteger(n) || n < 1 || n > sources.length || !text) continue
      const problems = checkCustomerTranslation(sources[n - 1], text, language)
      const prev = result.get(n)
      // A passing translation is kept over a failing one, never the reverse.
      if (!prev || prev.problem) result.set(n, { text, problem: problems.length ? problems.map(p => p.text).join('; ') : null })
    }
    const redo = sources.map((s, i) => ({ s, n: i + 1, r: result.get(i + 1) })).filter(x => !x.r || x.r.problem)
    if (redo.length === 0) break
    messages.push({ role: 'assistant', content: reply.text })
    messages.push({ role: 'user', content: `Translate these again, keeping every number, price and date exactly as in the original: ${redo.map(x => `${x.n}${x.r?.problem ? ` (${x.r.problem})` : ' (left out)'}`).join(', ')}. Give the whole list again.` })
  }
  return sources.map((source, i) => {
    const r = result.get(i + 1)
    return { source, text: r?.text ?? null, problem: r ? r.problem : 'Not translated.' }
  })
}

/**
 * Drafts every sentence that has no translation yet (and, with `retry`, those
 * a person has not fixed after a failed check). Approved ones are never
 * touched. Returns how many were drafted.
 */
export async function draftMissing(
  db: SupabaseClient,
  input: { tenantId: string; language: TranslatedLanguage; sources: readonly string[]; retry?: boolean; avoid?: readonly string[] },
  callModel: ModelCall,
): Promise<{ drafted: number; failed: number }> {
  const items = await translationItems(db, input.tenantId, input.language, input.sources)
  const todo = [...new Set(items.filter(i => i.status === 'missing' || (input.retry && i.status === 'failed_check')).map(i => normalizeSource(i.source)))]
  let drafted = 0, failed = 0
  for (let i = 0; i < todo.length; i += BATCH) {
    const batch = await draftBatch(input.language, todo.slice(i, i + BATCH), callModel, input.avoid ?? [])
    const rows = batch.filter(b => b.text).map(b => ({
      tenant_id: input.tenantId,
      language: input.language,
      source_hash: sourceHash(b.source),
      source: b.source.slice(0, 4000),
      text: b.text!,
      status: b.problem ? 'failed_check' : 'draft',
      problem: b.problem,
      updated_at: new Date().toISOString(),
    }))
    if (rows.length) {
      const { error } = await db.from('customer_translations').upsert(rows, { onConflict: 'tenant_id,language,source_hash' })
      if (error) throw new Error(`Could not save the translations: ${error.message}`)
    }
    drafted += rows.filter(r => r.status === 'draft').length
    failed += batch.length - rows.filter(r => r.status === 'draft').length
  }
  return { drafted, failed }
}

/**
 * The sender's approval (D2): each text as they leave it, checked again —
 * an edit may not change a fact either. Returns the ones refused.
 */
export async function approveTranslations(
  db: SupabaseClient,
  input: { tenantId: string; language: TranslatedLanguage; userId: string; items: ReadonlyArray<{ source: string; text: string }> },
): Promise<{ approved: number; refused: Array<{ source: string; problem: string }> }> {
  const refused: Array<{ source: string; problem: string }> = []
  const now = new Date().toISOString()
  const rows = input.items.flatMap(it => {
    const source = normalizeSource(it.source)
    const text = it.text.trim()
    if (!source || !text) return []
    const problems = checkCustomerTranslation(source, text, input.language)
    if (problems.length) {
      refused.push({ source, problem: problems.map(p => p.text).join('; ') })
      return []
    }
    return [{
      tenant_id: input.tenantId, language: input.language, source_hash: sourceHash(source), source: source.slice(0, 4000),
      text: text.slice(0, 6000), status: 'approved', problem: null, approved_by: input.userId, approved_at: now, updated_at: now,
    }]
  })
  if (rows.length) {
    const { error } = await db.from('customer_translations').upsert(rows, { onConflict: 'tenant_id,language,source_hash' })
    if (error) throw new Error(`Could not approve the translations: ${error.message}`)
  }
  return { approved: rows.length, refused }
}
