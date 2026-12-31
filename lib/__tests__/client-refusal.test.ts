import { describe, expect, it } from 'vitest'
import fs from 'fs'
import path from 'path'
import { sayRefusal } from '@/components/clients/sayRefusal'

const es = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/locales/es/clients.json'), 'utf8')) as Record<string, unknown>
const fill = (text: string, vars: Record<string, unknown> = {}) => text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]))
const t = ((text: string, vars?: Record<string, unknown>) => fill((es[text] as string) ?? text, vars)) as never
const tn = ((count: number, forms: { one: string; other: string }) => fill(count === 1 ? forms.one : forms.other, { count })) as never
const say = (error: string, language = 'es') => sayRefusal({ t, tn, language: language as never }, error)

describe('why the server refused something about a client', () => {
  const linked = 'Cannot delete this client — it has 1 itinerary(ies), 3 invoice(s) linked. Remove or reassign those first so no records are lost.'

  it('leaves English as the server said it', () => {
    expect(say(linked, 'en')).toBe(linked)
  })
  it('keeps every count of what is linked', () => {
    const said = say(linked)
    expect(said).toContain('No se puede eliminar este cliente')
    expect(said).toContain('1 itinerary, 3 invoices')
  })
  it('keeps the typed text and the limit', () => {
    expect(say('"ana@" is not an email address')).toContain('ana@')
    expect(say('At most 500 rows at a time.')).toContain('500')
  })
  it('shows a reason it does not know as it came', () => {
    expect(say('Something new')).toBe('Something new')
  })
})
