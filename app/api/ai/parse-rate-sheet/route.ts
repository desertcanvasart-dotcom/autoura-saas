// ============================================
// POST /api/ai/parse-rate-sheet — read a cruise rate sheet
// ============================================
// A PDF, a picture, or a pasted email / WhatsApp message → the prices as
// printed, for a person to check (lib/rates/sheet-reader). Nothing is saved
// here and the AI sees only the document: no rates, no company data.

import { NextRequest, NextResponse } from 'next/server'
import type Anthropic from '@anthropic-ai/sdk'
import { gateRole } from '@/lib/api-role-gate'
import { requireAuth } from '@/lib/supabase-server'
import { aiBudgetDenied, aiInputTooLong } from '@/lib/ai-guard'
import { createMessageWithRetry, getUserFriendlyError, replyText } from '@/lib/ai/anthropic-client'
import { CLAUDE_MODEL } from '@/lib/ai/models'
import { checkContractUpload, CONTRACT_REJECTION_MESSAGE, MAX_CONTRACT_BYTES } from '@/lib/supplier-contracts'
import { MAX_IMAGE_BYTES, MAX_MESSAGE_CHARS } from '@/lib/rates/sheet-reader/limits'
import { CRUISE_SHEET_SCHEMA, READER_REQUEST, READER_SYSTEM, checkCruiseSheet, sheetTooLong } from '@/lib/rates/sheet-reader/read-cruise-sheet'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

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
    if (!form) return refuse('Choose a file, or paste the message.', 400)
    const file = form.get('file')
    const pasted = String(form.get('text') ?? '').trim()

    const content: Anthropic.ContentBlockParam[] = []
    if (file instanceof File) {
      if (file.size > MAX_CONTRACT_BYTES) return refuse(CONTRACT_REJECTION_MESSAGE.too_large, 413)
      const bytes = new Uint8Array(await file.arrayBuffer())
      const verdict = checkContractUpload(bytes, file.type)
      if (!verdict.ok) return refuse(verdict.reason === 'type_not_allowed' ? 'Use a PDF, JPG, PNG or WebP file.' : CONTRACT_REJECTION_MESSAGE[verdict.reason], verdict.reason === 'too_large' ? 413 : 415)
      const data = Buffer.from(bytes).toString('base64')
      if (verdict.type === 'application/pdf') {
        content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } })
      } else if (verdict.type === 'image/jpeg' || verdict.type === 'image/png' || verdict.type === 'image/webp') {
        if (bytes.length > MAX_IMAGE_BYTES) return refuse('This picture is too large to read. Try a smaller one.', 413)
        content.push({ type: 'image', source: { type: 'base64', media_type: verdict.type, data } })
      } else return refuse('Use a PDF, JPG, PNG or WebP file.', 415)
    } else if (pasted) {
      const tooLong = aiInputTooLong(pasted, MAX_MESSAGE_CHARS)
      if (tooLong) return tooLong
      content.push({ type: 'document', source: { type: 'text', media_type: 'text/plain', data: pasted }, title: 'Message from the supplier' })
    } else return refuse('Choose a file, or paste the message.', 400)
    content.push({ type: 'text', text: READER_REQUEST })

    const message = await createMessageWithRetry({
      model: CLAUDE_MODEL,
      max_tokens: 21000,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: CRUISE_SHEET_SCHEMA as unknown as Record<string, unknown> } },
      system: READER_SYSTEM,
      messages: [{ role: 'user', content }],
    }, { maxRetries: 1 })

    // A sheet read in part is never shown as the whole.
    const tooLong = 'This sheet is too long to read in one go. Split it, for example one ship or one season at a time.'
    if (message.stop_reason === 'max_tokens') return refuse(tooLong, 422)
    let reply: unknown = null
    if (message.stop_reason !== 'refusal') {
      try { reply = JSON.parse(replyText(message)) } catch { console.error('[parse-rate-sheet] reply was not valid JSON') }
    }
    if (sheetTooLong(reply)) return refuse(tooLong, 422)
    const sheet = checkCruiseSheet(reply, file instanceof File ? undefined : pasted)
    if (!sheet) return refuse('This sheet could not be read. Try a clearer copy.', 422)
    if (sheet.lines.length === 0) {
      return refuse(['No cruise prices were found.', ...sheet.unclear.slice(0, 2)].join(' '), 422)
    }
    return NextResponse.json({ success: true, data: sheet })
  } catch (error) {
    console.error('POST parse-rate-sheet error:', error)
    const friendly = getUserFriendlyError(error)
    return refuse(friendly.message, friendly.status)
  }
}
