// ============================================
// The typeface of the quote PDFs (components/pdf/*)
// ============================================
// They used Helvetica, react-pdf's built-in face, which is Latin-1 only: a
// Japanese or Russian client name, trip name, note or tenant name came out
// garbled or blank, and the "⚠" in the B2B tour-leader note could not be
// drawn. Noto Sans JP (assets/fonts, SIL OFL) covers Latin, Cyrillic, Greek
// and Japanese, and has both weights so bold stays bold. It has no Hangul and
// only part of simplified Chinese, so a quote in Korean or Chinese uses Noto
// Sans KR or SC instead (quotePdfFont). Those are OpenType (CFF) files from
// notofonts/noto-cjk; react-pdf embeds only the characters a quote uses.
//
// Registered once, on first import, from files on disk. If they are missing
// (a build that did not trace them), the PDFs fall back to Helvetica rather
// than failing: wrong glyphs for some names beat no quote at all.

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { Font } from '@react-pdf/renderer'
import { breakablePieces } from './line-units'

const DIR = join(process.cwd(), 'assets', 'fonts')
const REGULAR = join(DIR, 'NotoSansJP-Regular.ttf')
const BOLD = join(DIR, 'NotoSansJP-Bold.ttf')

function register(): boolean {
  if (!existsSync(REGULAR) || !existsSync(BOLD)) {
    console.error(`quote PDFs: ${DIR} has no Noto Sans JP; falling back to Helvetica`)
    return false
  }
  Font.register({
    family: 'NotoSansJP',
    fonts: [{ src: REGULAR }, { src: BOLD, fontWeight: 'bold' }],
  })
  // Long names are not split mid-word into hyphenated fragments.
  // Japanese and Chinese, which have no spaces, break between characters.
  Font.registerHyphenationCallback(breakablePieces)
  return true
}

const registered = register()

/** The family every quote PDF style uses; bold comes from fontWeight: 'bold'. */
export const QUOTE_PDF_FONT = registered ? 'NotoSansJP' : 'Helvetica'

// The faces for Korean and Chinese quotes. Registering costs nothing: react-pdf
// reads a file only when a document uses its family.
const BY_LANGUAGE: Record<string, { family: string; file: string }> = {
  ko: { family: 'NotoSansKR', file: 'NotoSansKR' },
  zh: { family: 'NotoSansSC', file: 'NotoSansSC' },
}

const languageFonts = new Map<string, string>()
for (const [language, { family, file }] of Object.entries(BY_LANGUAGE)) {
  const regular = join(DIR, `${file}-Regular.otf`)
  const bold = join(DIR, `${file}-Bold.otf`)
  if (!existsSync(regular) || !existsSync(bold)) {
    console.error(`quote PDFs: ${DIR} has no ${family}; ${language} quotes use ${QUOTE_PDF_FONT}`)
    continue
  }
  Font.register({ family, fonts: [{ src: regular }, { src: bold, fontWeight: 'bold' }] })
  languageFonts.set(language, family)
}

/**
 * The face for a quote in this language: Noto Sans SC or KR for Chinese and
 * Korean, otherwise QUOTE_PDF_FONT. A Chinese quote may carry a Korean name and
 * the other way round: react-pdf takes each character from the first face in
 * the list that has it, so each falls back on the other, then on Noto Sans JP.
 */
export function quotePdfFont(language?: string | null): string | string[] {
  const own = language ? languageFonts.get(language) : undefined
  if (!own) return QUOTE_PDF_FONT
  const others = [...languageFonts.values()].filter(f => f !== own)
  return [own, ...others, QUOTE_PDF_FONT]
}
