import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'fs'

// Running agents read with the service role through hand-written selects; the
// fakes in agent-runtime.test.ts can't see a column that doesn't exist
// (tenants has company_name, not name — found in the pilot, 2026-12-04).
// Every literal .from('t').select('a, b') in these files must name real columns.

const types = readFileSync('types/database.types.ts', 'utf8')

function rowColumns(table: string): Set<string> | null {
  const start = types.indexOf(`      ${table}: {\n        Row: {`)
  if (start < 0) return null
  const body = types.slice(start, types.indexOf('        }', start + 20))
  return new Set([...body.matchAll(/^\s{10}([a-z_0-9]+)\??:/gm)].map(m => m[1]))
}

const FILES = [
  ...readdirSync('lib/agents/runtime').map(f => `lib/agents/runtime/${f}`),
  'app/api/tasks/[id]/run/route.ts',
  'app/api/settings/agents/route.ts',
  'app/api/settings/agents/[id]/runs/route.ts',
]

describe('running agents read real columns', () => {
  it('every literal select names columns of its table', () => {
    const problems: string[] = []
    let checked = 0
    for (const file of FILES) {
      const src = readFileSync(file, 'utf8')
      for (const m of src.matchAll(/from\('([a-z_]+)'\)\s*\.select\('([^']+)'/g)) {
        const cols = rowColumns(m[1])
        if (!cols) { problems.push(`${file}: no table ${m[1]}`); continue }
        for (const c of m[2].split(',').map(s => s.trim()).filter(Boolean)) {
          checked++
          if (!cols.has(c)) problems.push(`${file}: ${m[1]}.${c}`)
        }
      }
    }
    expect(problems).toEqual([])
    expect(checked).toBeGreaterThan(20)
  })
})
