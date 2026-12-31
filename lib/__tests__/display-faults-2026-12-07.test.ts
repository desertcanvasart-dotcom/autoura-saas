import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('app/globals.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

describe('form defaults in globals.css', () => {
  it('never outrank a utility class on the field', () => {
    // input[type="text"] weighs more than .w-40, wherever Tailwind puts it, so
    // the types may only appear inside :where().
    const outsideWhere = css.replace(/:where\([^)]*\)/g, '')
    expect(outsideWhere).not.toMatch(/(input|select|textarea)\[/)
    expect(css).toMatch(/input:where\(\[type="text"\]/)
  })

  it('a dropdown in a row keeps its own width', () => {
    expect(css).toMatch(/:where\(\.flex, \.inline-flex\) > select \{\s*width: auto;/)
  })
})

describe('trip profit page', () => {
  it('names every status an invoice can have, so none falls back to Draft', () => {
    const page = readFileSync('app/profit-loss/[id]/page.tsx', 'utf8')
    const config = page.split('const STATUS_CONFIG')[1].split('\n}')[0]
    for (const s of ['draft', 'sent', 'viewed', 'partially_paid', 'paid', 'overdue', 'cancelled']) {
      expect(config).toMatch(new RegExp(`^  ${s}: \\{ label:`, 'm'))
    }
    expect(config).toContain("partially_paid: { label: msg('Part paid')")
  })
})
