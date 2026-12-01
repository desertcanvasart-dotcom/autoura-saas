// ============================================
// A PostgREST-shaped query builder over the agent's pg transaction
// ============================================
// Existing lib code (the finance loaders, the service-line transition) talks
// to a SupabaseClient. /api/v1 must not: it runs inside withAgent's
// transaction as the agent, under row-level security. This is the small
// subset of the builder that code uses, turned into one parameterised
// statement on `tx`, so an agent's request runs the app's own logic on the
// app's own rows:
//
//   reads:   from(t).select(cols).eq/neq/is/in(...).order().range()/limit()
//            [.maybeSingle()/.single()]
//   writes:  insert(row | rows) / update(patch) / delete(), filtered with
//            eq/neq/is/in, optionally .select(cols?) to return the rows
//
// Plain column lists only: no embedded resources, no `select *` on a read.
// Anything else throws, so a caller that needs more fails loudly instead of
// silently reading or writing too much. Queries on one connection are queued.

import type { PoolClient } from 'pg'

type Err = { message: string; code?: string }
type Result<T> = { data: T; error: Err | null }

const IDENT = /^[a-z_][a-z0-9_]*$/

function ident(name: string): string {
  if (!IDENT.test(name)) throw new Error(`pg-query: unsupported name "${name}"`)
  return `"${name}"`
}

function columnList(cols: string, allowStar: boolean): string {
  const parts = cols.split(',').map(c => c.trim()).filter(Boolean)
  if (parts.length === 1 && parts[0] === '*') {
    if (!allowStar) throw new Error('pg-query: select * is not allowed on an agent read')
    return '*'
  }
  return parts.map(ident).join(', ')
}

type Mode = { kind: 'select' } | { kind: 'insert'; rows: Record<string, unknown>[] } | { kind: 'update'; patch: Record<string, unknown> } | { kind: 'delete' }

class Query<T = Record<string, unknown>> implements PromiseLike<Result<T[]>> {
  private mode: Mode = { kind: 'select' }
  private cols = ''
  private returning: string | null = null
  private where: string[] = []
  private params: unknown[] = []
  private orders: string[] = []
  private lim: number | null = null
  private off = 0

  constructor(private tx: PoolClient, private table: string, private queue: { last: Promise<unknown> }) {
    ident(table)
  }

  select(cols?: string): this {
    if (this.mode.kind === 'select') this.cols = columnList(cols ?? '', false)
    else this.returning = cols === undefined || cols.trim() === '' ? '*' : columnList(cols, true)
    return this
  }

  insert(rows: Record<string, unknown> | Record<string, unknown>[]): this {
    const list = Array.isArray(rows) ? rows : [rows]
    if (list.length === 0) throw new Error('pg-query: insert of nothing')
    this.mode = { kind: 'insert', rows: list }
    return this
  }

  update(patch: Record<string, unknown>): this {
    if (!Object.keys(patch).length) throw new Error('pg-query: empty update')
    this.mode = { kind: 'update', patch }
    return this
  }

  delete(): this {
    this.mode = { kind: 'delete' }
    return this
  }

  eq(col: string, value: unknown): this {
    this.params.push(value)
    this.where.push(`${ident(col)} = $${this.params.length}`)
    return this
  }

  neq(col: string, value: unknown): this {
    this.params.push(value)
    this.where.push(`${ident(col)} is distinct from $${this.params.length}`)
    return this
  }

  is(col: string, value: null | boolean): this {
    if (value !== null && typeof value !== 'boolean') throw new Error('pg-query: is() takes null, true or false')
    this.where.push(`${ident(col)} is ${value === null ? 'null' : value ? 'true' : 'false'}`)
    return this
  }

  in(col: string, values: readonly unknown[]): this {
    if (values.length === 0) { this.where.push('false'); return this }
    this.params.push([...values].map(String))
    this.where.push(`${ident(col)}::text = any($${this.params.length}::text[])`)
    return this
  }

  order(col: string, opts?: { ascending?: boolean }): this {
    this.orders.push(`${ident(col)} ${opts?.ascending === false ? 'desc' : 'asc'}`)
    return this
  }

  range(from: number, to: number): this {
    this.off = Math.max(0, Math.trunc(from))
    this.lim = Math.max(0, Math.trunc(to) - this.off + 1)
    return this
  }

  limit(n: number): this {
    this.lim = Math.max(0, Math.trunc(n))
    return this
  }

  sql(): { text: string; values: unknown[] } {
    const t = `public.${ident(this.table)}`
    const whereSql = this.where.length ? ` where ${this.where.join(' and ')}` : ''
    const ret = this.returning ? ` returning ${this.returning}` : ''
    const m = this.mode
    if (m.kind === 'select') {
      if (!this.cols) throw new Error('pg-query: call select() first')
      let text = `select ${this.cols} from ${t}${whereSql}`
      if (this.orders.length) text += ` order by ${this.orders.join(', ')}`
      if (this.lim !== null) text += ` limit ${this.lim}`
      if (this.off) text += ` offset ${this.off}`
      return { text, values: this.params }
    }
    if (m.kind === 'insert') {
      const cols = [...new Set(m.rows.flatMap(r => Object.keys(r)))]
      const values: unknown[] = []
      const tuples = m.rows.map(r => `(${cols.map(c => {
        if (!(c in r)) return 'default'
        values.push(jsonish(r[c]))
        return `$${values.length}`
      }).join(', ')})`)
      return { text: `insert into ${t} (${cols.map(ident).join(', ')}) values ${tuples.join(', ')}${ret}`, values }
    }
    if (!this.where.length) throw new Error(`pg-query: refusing to ${m.kind} every row of ${this.table}`)
    if (m.kind === 'update') {
      const sets: string[] = []
      const values = [...this.params]
      for (const [c, v] of Object.entries(m.patch)) { values.push(jsonish(v)); sets.push(`${ident(c)} = $${values.length}`) }
      // The WHERE placeholders were numbered first, so they keep their numbers.
      return { text: `update ${t} set ${sets.join(', ')}${whereSql}${ret}`, values }
    }
    return { text: `delete from ${t}${whereSql}${ret}`, values: this.params }
  }

  private run(): Promise<Result<T[]>> {
    // One connection runs one query at a time. The finance loader fires its
    // reads with Promise.all; queue them rather than overlap them on `tx`.
    const next = this.queue.last.catch(() => undefined).then(async (): Promise<Result<T[]>> => {
      try {
        const { text, values } = this.sql()
        const { rows } = await this.tx.query(text, values)
        return { data: (rows ?? []) as T[], error: null }
      } catch (e) {
        return { data: [] as T[], error: { message: (e as Error).message, code: (e as { code?: string }).code } }
      }
    })
    this.queue.last = next
    return next
  }

  async maybeSingle(): Promise<Result<T | null>> {
    if (this.mode.kind === 'select') this.lim = 2
    const r = await this.run()
    if (r.error) return { data: null, error: r.error }
    if (r.data.length > 1) return { data: null, error: { message: 'more than one row' } }
    return { data: r.data[0] ?? null, error: null }
  }

  async single(): Promise<Result<T | null>> {
    const r = await this.maybeSingle()
    if (!r.error && r.data === null) return { data: null, error: { message: 'no rows', code: 'PGRST116' } }
    return r
  }

  then<A = Result<T[]>, B = never>(ok?: ((v: Result<T[]>) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return this.run().then(ok, bad)
  }
}

/** Objects and arrays of objects go in as JSON; everything else as is. */
function jsonish(v: unknown): unknown {
  if (v !== null && typeof v === 'object' && !(v instanceof Date) && !(Array.isArray(v) && v.every(x => typeof x !== 'object'))) return JSON.stringify(v)
  return v
}

/** A `{ from(table) }` client that runs on the agent's transaction. */
export function pgClient(tx: PoolClient) {
  const queue = { last: Promise.resolve() as Promise<unknown> }
  return { from: <T = Record<string, unknown>>(table: string) => new Query<T>(tx, table, queue) }
}
