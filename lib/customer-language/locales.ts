import type { CustomerLanguage } from './languages'

/** How each language writes dates and numbers. Apart from ./languages, so a
 *  PDF made in the browser does not carry every language's name. */
export const LOCALES: Record<CustomerLanguage, string> = {
  en: 'en-GB', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', ja: 'ja-JP',
  pt: 'pt-BR', nl: 'nl-NL', ru: 'ru-RU', zh: 'zh-CN', ko: 'ko-KR',
}
