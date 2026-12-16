// ============================================
// Searching message templates (the composer's Templates list)
// ============================================
// Every word typed must appear somewhere in the template's name, subject or
// wording, ignoring case and accents: "pago enlace" finds "Sawa — Payment
// link (ES)" by its Spanish text, "date es" finds the Spanish date notices.

const fold = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Template text without markup, for matching only. */
const plain = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ')

export function templateMatches(
  t: { name?: string | null; subject?: string | null; content?: string | null },
  query: string,
): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const hay = fold(`${t.name ?? ''} ${t.subject ?? ''} ${plain(t.content ?? '')}`)
  return words.every(w => hay.includes(w))
}
