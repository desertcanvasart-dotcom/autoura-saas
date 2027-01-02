// The help pages' own words in another language: the contents list (names
// and summaries of every page) and the few words of the frame around a page.
// A help page itself is a translated file under app/(public)/<language>/docs.

import es from './es/docs-toc.json'
import fr from './fr/docs-toc.json'
import type { SiteLanguage } from './paths'

type Item = { title: string; navLabel?: string; description: string }
type List = { categories: Record<string, string>; items: Record<string, Item>; frame: Record<string, string> }

const LISTS: Partial<Record<SiteLanguage, List>> = { es, fr }

export const docList = (language: SiteLanguage): List | null => LISTS[language] ?? null

/** A contents entry in a language; the English entry when the language has none. */
export function docItemIn<T extends { href: string; title: string; navLabel?: string; description: string }>(item: T, language: SiteLanguage): T {
  const own = docList(language)?.items[item.href]
  return own ? { ...item, ...own } : item
}

/** A word of the frame (menu, pager, contents page) in a language. */
export function docWord(english: string, language: SiteLanguage, vars?: Record<string, string>): string {
  const text = docList(language)?.frame[english] ?? english
  return vars ? text.replace(/\{(\w+)\}/g, (whole, name) => vars[name] ?? whole) : text
}

/** What the frame around a help page shows, for the client component that draws it. */
export function docFrameLabels(language: SiteLanguage): { categories: Record<string, string>; items: Record<string, string>; frame: Record<string, string> } | undefined {
  const own = docList(language)
  if (!own) return undefined
  return {
    categories: own.categories,
    items: Object.fromEntries(Object.entries(own.items).map(([href, item]) => [href, item.navLabel ?? item.title])),
    frame: own.frame,
  }
}
