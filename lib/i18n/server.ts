// The staff app's words on the server, for the few notes a route composes from
// several parts (a trip's "needs attention" list). A whole phrase needs none of
// this: mark it with msg() and the screen translates it.

import { joinLists } from './lists'
import { formatAmount, formatDate } from './format'
import { DICTIONARY_AREAS, ENGLISH, isUiLanguage, translate, translatePlural, type Dictionary, type LetterWords, type TripWords } from './core'

/** The words a person's messages go out in: the language of their own screens. */
export async function letterWords(language: unknown): Promise<LetterWords> {
  const known = isUiLanguage(language) ? language : 'en'
  return { ...(await serverWords(known)), language: known }
}

/** `language` is what the screen asked for; anything unknown is English. */
export async function serverWords(language: unknown): Promise<TripWords> {
  if (!isUiLanguage(language) || language === 'en') return ENGLISH
  const lists = await Promise.all(
    DICTIONARY_AREAS.map(area => import(`@/public/locales/${language}/${area}.json`).then(m => m.default as Dictionary)),
  )
  const dict = joinLists(lists, language)
  return {
    t: (text, vars, context) => translate(dict, text, vars, context),
    tn: (count, forms, vars) => translatePlural(dict, language, count, forms, vars),
    money: (value, currency) => formatAmount(value, currency, language),
    day: value => formatDate(value, language),
  }
}
