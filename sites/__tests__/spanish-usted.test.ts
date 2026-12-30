import { describe, expect, it } from 'vitest'
import { translationPrompt } from '@/lib/publish/engine/translate'
import { es } from '../i18n/es'

// The websites speak to travellers as "usted" (owner, 2026-12-30). Half of the
// file once said "tú", so one page used both.
const TU = /(?<!\p{L})(tú|tu|tus|te|ti|contigo|tuy[oa]s?|elige|dinos|mira|envía|envías|consulta (?:cualquier|los)|confirma|cuéntanos|escríbenos|pregúntanos|pregunta por|contacta|combínalo|planifica|prefieres|pagas|ves|buscas|encuentras|quieras|viajas|tratas|puedes|quieres|tienes)(?!\p{L})/iu

describe('the websites’ Spanish', () => {
  it('addresses the traveller as usted, never tú', () => {
    expect(Object.entries(es).filter(([, text]) => TU.test(text))).toEqual([])
  })
  it('asks the AI for the same', () => {
    const ask = (language: string) => translationPrompt({ language, glossary: [], avoid: [], sources: ['Guide'] } as never)
    expect(ask('es')).toContain('addressing the traveller as "usted"')
    expect(ask('fr')).toContain('Translate into French.')
  })
})
