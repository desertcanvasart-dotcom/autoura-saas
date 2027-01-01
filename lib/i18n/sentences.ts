// A finished English sentence, matched to the phrase it was made from: its fixed
// words are looked up, the names and figures in it are kept. Used for alerts
// (lib/bell-words.ts) and for what the server answers (public/locales/<code>/server.json).

export interface Pattern { text: string; names: string[]; find: RegExp; weight: number }

export function pattern(text: string): Pattern {
  const names: string[] = []
  const find = text.split(/(\{\w+\})/).map(part => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1]
    if (!name) return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    names.push(name)
    return name === 'count' || name === 'all' ? '(\\d+|Some)' : '(.+?)'
  }).join('')
  return { text, names, find: new RegExp(`^${find}$`, 's'), weight: text.replace(/\{\w+\}/g, '').length }
}

/** The one that says most first: "… accepted quote X: booked as Y" before "… accepted quote X". */
export const mostFirst = <P extends Pattern>(list: P[]) => list.sort((a, z) => z.weight - a.weight)

/** "5 Jan", "5 January 2027" and 2027-01-05 in the reader's words; anything else as it is. */
export function dayIn(text: string, locale: string): string {
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(text)
  const word = /[A-Za-z]{3,}/.exec(text)?.[0]
  if (!iso && (!word || !/\d/.test(text))) return text
  const hasYear = /\d{4}/.test(text)
  const date = new Date(iso ? `${text}T12:00:00` : hasYear ? text : `${text} 2024`)
  if (Number.isNaN(date.getTime())) return text
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: !iso && word!.length > 3 ? 'long' : 'short', ...(hasYear ? { year: 'numeric' } : {}) }).format(date)
}

/** Values that are themselves something the app says. */
const SAID = new Set(['why', 'rest', 'what', 'problem', 'fix', 'state', 'next', 'level', 'kind', 'page', 'note', 'tier', 'detail', 'some'])

/** `look`: the phrase in the reader's language, or undefined when the lists do not have it. */
export function sentenceFinder(phrases: readonly string[], locale: string, look: (english: string, count?: string) => string | undefined) {
  const list = mostFirst(phrases.filter(text => /\{\w+\}/.test(text)).map(text => pattern(text)))
  const seen = new Map<string, string | undefined>()
  const say = (text: string): string => look(text) ?? find(text) ?? text

  function valueIn(name: string, value: string): string {
    if (name === 'day' || name === 'date') return dayIn(value, locale)
    if (name === 'problems') return value.split('; ').map(say).join('; ')
    return SAID.has(name) ? say(value) : value
  }

  /** The sentence in the reader's language; undefined when it is none of ours. */
  function find(text: string): string | undefined {
    if (typeof text !== 'string' || !text || text.length > 1500) return undefined
    if (seen.has(text)) return seen.get(text)
    let said: string | undefined
    for (const p of list) {
      const match = p.find.exec(text)
      const phrase = match && look(p.text, match[p.names.indexOf('count') + 1])
      if (!phrase) continue
      const vars = new Map(p.names.map((name, i) => [name, valueIn(name, match[i + 1])]))
      said = phrase.replace(/\{(\w+)\}/g, (whole, name) => vars.get(name) ?? whole)
      break
    }
    if (seen.size > 500) seen.clear()
    seen.set(text, said)
    return said
  }
  return find
}
