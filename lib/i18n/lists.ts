import { DICTIONARY_AREAS, UI_LANGUAGES, finders, type Dictionary, type UiLanguage } from './core'
import { sentenceFinder } from './sentences'

/** A language's lists as one, in the order of DICTIONARY_AREAS. */
export function joinLists(lists: readonly Dictionary[], language: UiLanguage): Dictionary {
  const dict: Dictionary = Object.assign({}, ...lists)
  let find: ((english: string) => string | undefined) | null = null
  finders.set(dict, english => {
    // Made the first time a phrase is missing.
    find ??= sentenceFinder(Object.keys(lists[DICTIONARY_AREAS.indexOf('server')] ?? {}), UI_LANGUAGES[language].locale, (text, count) => {
      const entry = dict[text]
      return typeof entry === 'object' ? (count === '1' ? entry.one : entry.other) : entry
    })
    return find(english)
  })
  return dict
}
