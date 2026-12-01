// ============================================
// A PostgREST-shaped query builder over the agent's pg transaction
// ============================================
// The finance code (lib/trip-pnl-load.ts, lib/fx-report.ts) reads through a
// SupabaseClient. /api/v1 must not: it runs inside withAgent's transaction as
// the agent, under row-level security. This is the small subset of the
// builder that code uses — from / select / eq / in / order / range / limit /
// maybeSingle — turned into one parameterised SELECT on `tx`. So the P&L an
// agent reads is computed by the same code, from the same rows, as the
// app's own report.
//
// Only plain column lists: no embedded resources, no filters beyond the
// above. Anything else throws, so a caller that needs more fails loudly
// instead of silently reading too much.

import type { PoolClient } from 'pg'

type Result<T> = { data: T; error: { message: string } | null }

const IDENT = /^[a-z_][a-z0-9_]*$/

function ident(name: string): string {
  if (!IDENT.test(name)) throw new Error(`pg-query: unsupported name "${name}"`)
  return `"${name}"`
}

function columnList(cols: string): string {
  const parts = cols.split(',').map(c => c.trim()).filter(Boolean)
  if (parts.length === 1 && parts[0] === '*') throw new Error('pg-query: select * is not allowed for agents')
  return parts.map(ident).join(', ')
}

class Query<T = Record<string, unknown>> implements PromiseLike<Result<T[]>> {
  private cols = ''
  private where: string[] = []
  private params: unknown[] = []
  private orders: string[] = []
  private lim: number | null = null
  private off = 0

  constructor(private tx: PoolClient, private table: string, private queue: { last: Promise<unknown> }) {
    ident(table)
  }

  select(cols: string): this {
    this.cols = columnList(cols)
    return this
  }

  eq(col: string, value: unknown): this {
    this.params.push(value)
    this.where.push(`${ident(col)} = $${this.params.length}`)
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
    if (!this.cols) throw new Error('pg-query: call select() first')
    let text = `select ${this.cols} from public.${ident(this.table)}`
    if (this.where.length) text += ` where ${this.where.join(' and ')}`
    if (this.orders.length) text += ` order by ${this.orders.join(', ')}`
    if (this.lim !== null) text += ` limit ${this.lim}`
    if (this.off) text += ` offset ${this.off}`
    return { text, values: this.params }
  }

  private run(): Promise<Result<T[]>> {
    // One connection runs one query at a time. The finance loader fires its
    // reads with Promise.all; queue them rather than overlap them on `tx`.
    const next = this.queue.last.catch(() => undefined).then(async (): Promise<Result<T[]>> => {
      try {
        const { text, values } = this.sql()
        const { rows } = await this.tx.query(text, values)
        return { data: rows as T[], error: null }
      } catch (e) {
        return { data: [] as T[], error: { message: (e as Error).message } }
      }
    })
    this.queue.last = next
    return next
  }

  async maybeSingle(): Promise<Result<T | null>> {
    this.lim = 2
    const r = await this.run()
    if (r.error) return { data: null, error: r.error }
    if (r.data.length > 1) return { data: null, error: { message: 'more than one row' } }
    return { data: r.data[0] ?? null, error: null }
  }

  then<A = Result<T[]>, B = never>(ok?: ((v: Result<T[]>) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return this.run().then(ok, bad)
  }
}

/** A `{ from(table) }` client that runs on the agent's transaction. */
export function pgClient(tx: PoolClient) {
  const queue = { last: Promise.resolve() as Promise<unknown> }
  return { from: <T = Record<string, unknown>>(table: string) => new Query<T>(tx, table, queue) }
}
