// ============================================
// POST /api/email/translate — an incoming email, in the reader's language
// ============================================
// Body: { text, target }  (target: a code from READ_LANGUAGES, default 'en')
// Returns { success, translation, source_language, trimmed }. Translates only
// the new part of the email (latestReplyText); stores and sends nothing.
// Rules: lib/email/translate-email.ts.

import { msg } from '@/lib/i18n/core'
import { billTo } from '@/lib/ai/usage'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { aiBudgetDenied, aiInputTooLong } from '@/lib/ai-guard'
import { createMessageWithRetry, getUserFriendlyError, isAiServiceError, replyText } from '@/lib/ai/anthropic-client'
import { whatsappModel } from '@/lib/ai/models'
import { buildTranslatePrompt, latestReplyText, MAX_TRANSLATE_EMAIL_CHARS, parseTranslateReply, readLanguage } from '@/lib/email/translate-email'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth()
    if (auth.error || !auth.tenant_id || !auth.user) {
      return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: auth.status })
    }
    const overBudget = await aiBudgetDenied(auth.user.id, auth.tenant_id)
    if (overBudget) return overBudget

    const body = await request.json().catch(() => ({}))
    const raw = typeof body.text === 'string' ? body.text : ''
    const { text, trimmed } = latestReplyText(raw)
    if (!text) return NextResponse.json({ success: false, error: msg('This email has no text to translate') }, { status: 400 })
    const tooLong = aiInputTooLong(text, MAX_TRANSLATE_EMAIL_CHARS)
    if (tooLong) return tooLong
    const target = readLanguage(body.target)

    const prompt = buildTranslatePrompt(text, target.code)
    let result: ReturnType<typeof parseTranslateReply> = null
    try {
      const resp = await billTo(auth.tenant_id, 'Translation', () => createMessageWithRetry({
        model: whatsappModel(),
        // Room for adaptive thinking plus a long email.
        max_tokens: 16000,
        system: prompt.system,
        messages: [{ role: 'user', content: prompt.user }],
      }))
      result = parseTranslateReply(replyText(resp))
    } catch (err) {
      if (isAiServiceError(err)) {
        const e = getUserFriendlyError(err)
        return NextResponse.json({ success: false, error: e.message }, { status: e.status })
      }
      throw err
    }
    if (!result) return NextResponse.json({ success: false, error: msg('The translation came back empty — try again.') }, { status: 502 })

    return NextResponse.json({
      success: true,
      translation: result.translation,
      source_language: result.sourceLanguage,
      target: target.code,
      // Earlier quoted messages were left out.
      trimmed,
    })
  } catch (err) {
    console.error('email translate error:', err)
    return NextResponse.json({ success: false, error: err instanceof Error ? err.message : 'Internal error' }, { status: 500 })
  }
}
