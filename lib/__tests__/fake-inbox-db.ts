// A small in-memory stand-in for the Supabase client: filters really filter,
// and unique keys really refuse, so the guards are exercised, not mocked.
/* eslint-disable @typescript-eslint/no-explicit-any */
export function fakeDb(tables: Record<string, any[]>, unique: Record<string, string[]> = {}) {
  let seq = 0
  return {
    tables,
    from(table: string) {
      const rows = (tables[table] ??= [])
      const where: Array<(r: any) => boolean> = []
      let op: { kind: 'select' | 'insert' | 'update' | 'delete'; value?: any } = { kind: 'select' }
      let order: { col: string; asc: boolean } | null = null
      let max = Infinity
      const run = () => {
        if (op.kind === 'insert') {
          const row = { id: `${table}-${++seq}`, ...op.value }
          const key = unique[table]
          if (key && rows.some(r => key.every(k => r[k] === row[k]))) return { data: null, error: { code: '23505', message: 'duplicate' } }
          rows.push(row)
          return { data: [row], error: null }
        }
        let hit = rows.filter(r => where.every(w => w(r)))
        if (op.kind === 'update') hit.forEach(r => Object.assign(r, op.value))
        if (op.kind === 'delete') tables[table] = rows.filter(r => !hit.includes(r))
        if (order) { const o = order; hit = [...hit].sort((a, b) => (a[o.col] < b[o.col] ? -1 : 1) * (o.asc ? 1 : -1)) }
        return { data: hit.slice(0, max), error: null }
      }
      const one = () => { const r = run(); return { ...r, data: Array.isArray(r.data) ? r.data[0] ?? null : null } }
      const q: any = {
        select: () => q,
        insert: (value: any) => { op = { kind: 'insert', value }; return q },
        update: (value: any) => { op = { kind: 'update', value }; return q },
        delete: () => { op = { kind: 'delete' }; return q },
        eq: (c: string, v: any) => { where.push(r => r[c] === v); return q },
        in: (c: string, v: any[]) => { where.push(r => v.includes(r[c])); return q },
        is: (c: string, v: any) => { where.push(r => (r[c] ?? null) === v); return q },
        not: (c: string, op: string, v: any) => {
          const listed = op === 'in' ? String(v).replace(/[()]/g, '').split(',') : null
          where.push(r => (listed ? !listed.includes(r[c]) : (r[c] ?? null) !== v))
          return q
        },
        neq: (c: string, v: any) => { where.push(r => r[c] !== v); return q },
        gte: (c: string, v: any) => { where.push(r => r[c] >= v); return q },
        gt: (c: string, v: any) => { where.push(r => r[c] > v); return q },
        ilike: (c: string, v: string) => { where.push(r => String(r[c] ?? '').toLowerCase() === v.replace(/\\(.)/g, '$1').toLowerCase()); return q },
        order: (col: string, o?: { ascending?: boolean }) => { order = { col, asc: o?.ascending !== false }; return q },
        limit: (n: number) => { max = n; return q },
        single: async () => one(),
        maybeSingle: async () => one(),
        then: (ok: any, no: any) => Promise.resolve(run()).then(ok, no),
      }
      return q
    },
  }
}
