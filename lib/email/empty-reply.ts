// A reply with nothing typed in it: only the blank line, the signature and the
// quoted email would go — the signature then reads as the whole message.

import { emailHtmlToText, splitOwnText } from './polish-email'

const squash = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Whether the person wrote anything above the signature and the quote. */
export function replyHasOwnText(html: string, signatureTexts: readonly string[] = []): boolean {
  let text = squash(emailHtmlToText(splitOwnText(html, signatureTexts).own))
  // A signature in bold or with links can stay in `own` (its first line is not
  // one run of HTML text): its words are not the person's message either.
  for (const sig of signatureTexts) {
    const s = squash(emailHtmlToText(sig))
    if (s) text = squash(text.split(s).join(' '))
  }
  return text.length > 0
}
