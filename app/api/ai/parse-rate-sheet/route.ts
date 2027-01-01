// ============================================
// POST /api/ai/parse-rate-sheet — read a cruise or hotel rate sheet
// ============================================
// A PDF, a picture, or a pasted email / WhatsApp message → the prices as
// printed, for a person to check (lib/rates/sheet-reader). Nothing is saved
// here and the AI sees only the document: no rates, no company data.

import { msg } from '@/lib/i18n/core'
import { billTo } from '@/lib/ai/usage'
import { NextRequest, NextResponse } from 'next/server'
import type Anthropic from '@anthropic-ai/sdk'
import { gateRole } from '@/lib/api-role-gate'
import { requireAuth } from '@/lib/supabase-server'
import { aiBudgetDenied, aiInputTooLong } from '@/lib/ai-guard'
import { createMessageWithRetry, getUserFriendlyError, replyText } from '@/lib/ai/anthropic-client'
import { CLAUDE_MODEL } from '@/lib/ai/models'
import { checkContractUpload, CONTRACT_REJECTION_MESSAGE, MAX_CONTRACT_BYTES } from '@/lib/supplier-contracts'
import { MAX_IMAGE_BYTES, MAX_MESSAGE_CHARS } from '@/lib/rates/sheet-reader/limits'
import { sheetTooLong } from '@/lib/rates/sheet-reader/read-checks'
import { CRUISE_READER_REQUEST, CRUISE_READER_SYSTEM, CRUISE_SHEET_SCHEMA, checkCruiseSheet } from '@/lib/rates/sheet-reader/read-cruise-sheet'
import { HOTEL_READER_REQUEST, HOTEL_READER_SYSTEM, HOTEL_SHEET_SCHEMA, checkHotelSheet } from '@/lib/rates/sheet-reader/read-hotel-sheet'
import { keepWaiting } from '@/lib/keep-waiting'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

const READERS = {
  cruise: { system: CRUISE_READER_SYSTEM, request: CRUISE_READER_REQUEST, schema: CRUISE_SHEET_SCHEMA, check: checkCruiseSheet, none: 'No cruise prices were found.', part: 'one ship or one season' },
  hotel: { system: HOTEL_READER_SYSTEM, request: HOTEL_READER_REQUEST, schema: HOTEL_SHEET_SCHEMA, check: checkHotelSheet, none: 'No hotel prices were found.', part: 'one hotel or one season' },
} as const

const refuse = (error: string, status: number) => NextResponse.json({ success: false, error }, { status })

export async function POST(request: NextRequest) {
  const roleGate = await gateRole('manage')
  if (roleGate) return roleGate
  const auth = await requireAuth()
  if (auth.error !== null) return refuse(auth.error, auth.status)
  const overBudget = await aiBudgetDenied(auth.user!.id, auth.tenant_id)
  if (overBudget) return overBudget

  try {
    const form = await request.formData().catch(() => null)
    if (!form) return refuse(msg('Choose a file, or paste the message.'), 400)
    const kind = form.get('kind') ?? 'cruise'
    if (kind !== 'cruise' && kind !== 'hotel') return refuse(msg('Choose hotels or cruises.'), 400)
    const file = form.get('file')
    const pasted = String(form.get('text') ?? '').trim()

    const content: Anthropic.ContentBlockParam[] = []
    if (file instanceof File) {
      if (file.size > MAX_CONTRACT_BYTES) return refuse(CONTRACT_REJECTION_MESSAGE.too_large, 413)
      const bytes = new Uint8Array(await file.arrayBuffer())
      const verdict = checkContractUpload(bytes, file.type)
      if (!verdict.ok) return refuse(verdict.reason === 'type_not_allowed' ? msg('Use a PDF, JPG, PNG or WebP file.') : CONTRACT_REJECTION_MESSAGE[verdict.reason], verdict.reason === 'too_large' ? 413 : 415)
      const data = Buffer.from(bytes).toString('base64')
      if (verdict.type === 'application/pdf') {
        content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } })
      } else if (verdict.type === 'image/jpeg' || verdict.type === 'image/png' || verdict.type === 'image/webp') {
        if (bytes.length > MAX_IMAGE_BYTES) return refuse(msg('This picture is too large to read. Try a smaller one.'), 413)
        content.push({ type: 'image', source: { type: 'base64', media_type: verdict.type, data } })
      } else return refuse(msg('Use a PDF, JPG, PNG or WebP file.'), 415)
    } else if (pasted) {
      const tooLong = aiInputTooLong(pasted, MAX_MESSAGE_CHARS)
      if (tooLong) return tooLong
      content.push({ type: 'document', source: { type: 'text', media_type: 'text/plain', data: pasted }, title: 'Message from the supplier' })
    } else return refuse(msg('Choose a file, or paste the message.'), 400)
    return await keepWaiting(billTo(auth.tenant_id, 'Rate sheets', () => readSheet(READERS[kind], content, file instanceof File ? undefined : pasted)))
  } catch (error) {
    return failed(error)
  }
}

function failed(error: unknown) {
  console.error('POST parse-rate-sheet error:', error)
  const friendly = getUserFriendlyError(error)
  return refuse(friendly.message, friendly.status)
}

async function readSheet(reader: (typeof READERS)[keyof typeof READERS], content: Anthropic.ContentBlockParam[], pasted: string | undefined) {
  try {
    const message = await createMessageWithRetry({
      model: CLAUDE_MODEL,
      max_tokens: 32000,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: reader.schema as unknown as Record<string, unknown> } },
      system: reader.system,
      messages: [{ role: 'user', content: [...content, { type: 'text', text: reader.request }] }],
    }, { maxRetries: 1, stream: true })

    // A sheet read in part is never shown as the whole.
    const tooLong = `This sheet is too long to read in one go. Split it, for example ${reader.part} at a time.`
    if (message.stop_reason === 'max_tokens') return refuse(tooLong, 422)
    let reply: unknown = null
    if (message.stop_reason !== 'refusal') {
      try { reply = JSON.parse(replyText(message)) } catch { console.error('[parse-rate-sheet] reply was not valid JSON') }
    }
    if (sheetTooLong(reply)) return refuse(tooLong, 422)
    const sheet = reader.check(reply, pasted)
    if (!sheet) return refuse(msg('This sheet could not be read. Try a clearer copy.'), 422)
    if (sheet.lines.length === 0) return refuse([reader.none, ...sheet.unclear.slice(0, 2)].join(' '), 422)
    return NextResponse.json({ success: true, data: sheet })
  } catch (error) {
    return failed(error)
  }
}
