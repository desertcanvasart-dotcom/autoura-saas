// The language of a customer's document, for server routes: the same answer as
// ./document-language, with that language's wording at hand.

import es from '@/public/locales/es/documents.json'
import { registerPack, type LanguagePack } from './packs'

registerPack('es', es as unknown as LanguagePack)

export { documentLanguage } from './document-language'
