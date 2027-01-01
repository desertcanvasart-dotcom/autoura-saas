// The language of the person an alert is SENT to (phone or email), where no
// screen is there to translate it. Their choice is kept with their login.
// Never throws: a language that cannot be read means English.

import { createAdminClient } from '@/lib/supabase-server'
import { resolveUiLanguage, UI_LANGUAGES, type UiLanguage } from '@/lib/i18n/core'
import { serverWords } from '@/lib/i18n/server'
import type { BellReader } from '@/lib/bell-words'

const KEEP_MS = 5 * 60_000
const known = new Map<string, { language: UiLanguage; until: number }>()

async function languageOf(userId: string): Promise<UiLanguage> {
  const kept = known.get(userId)
  if (kept && kept.until > Date.now()) return kept.language
  try {
    const { data, error } = await createAdminClient().auth.admin.getUserById(userId)
    if (error) throw error
    const language = resolveUiLanguage(data.user?.user_metadata?.ui_language, null)
    known.set(userId, { language, until: Date.now() + KEEP_MS })
    return language
  } catch (err) {
    console.error('[alerts] could not read the language of a login:', err instanceof Error ? err.message : err)
    return 'en'
  }
}

/** The words of one login; null for English, where an alert is sent as it is. */
export async function bellReaderOf(userId: string | null | undefined): Promise<BellReader | null> {
  const language = userId ? await languageOf(userId) : 'en'
  if (language === 'en') return null
  return { ...(await serverWords(language)), locale: UI_LANGUAGES[language].locale }
}

/** The same for a staff record, which has an email and not always a login. */
export async function bellReaderOfEmail(email: string | null | undefined): Promise<BellReader | null> {
  const wanted = email?.trim().toLowerCase()
  if (!wanted) return null
  try {
    const { data } = await createAdminClient().from('user_profiles').select('id').ilike('email', wanted.replace(/[\\%_]/g, c => `\\${c}`)).limit(1).maybeSingle()
    return await bellReaderOf(data?.id)
  } catch {
    return null
  }
}
