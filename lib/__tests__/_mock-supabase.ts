// In-memory Supabase mock for hermetic pricing-engine tests.
//
// Reproduces just enough of the supabase-js query builder for
// lib/auto-pricing-service.ts: from/select/eq/ilike/contains/or/order/limit
// plus the terminal forms (.single(), .maybeSingle(), and awaiting the
// builder directly -> { data: rows[], error }).
//
// Tests set the dataset with setMockTables({ table: rows }) before invoking
// the engine. See docs/PRICING-HARNESS-PLAN.md (Layer 0).

type Row = Record<string, any>
export type MockTables = Record<string, Row[]>

let currentTables: MockTables = {}
let maxRows: number | null = null

/** Cap every response at n rows, as PostgREST's max-rows does (null = off). */
export function setMockMaxRows(n: number | null): void {
  maxRows = n
}

/** Install the dataset the next engine call will read from. */
export function setMockTables(tables: MockTables): void {
  currentTables = tables
}

// Parse a PostgREST `.or()` expression like "direction.eq.arrival,direction.eq.both"
// or "tenant_id.eq.X,tenant_id.is.null" and keep rows matching ANY clause.
// `is.null` matches null AND absent columns — fixture rows carry no tenant_id,
// which mirrors prod's global catalog rows (tenant_id IS NULL).
function applyOr(rows: Row[], expr: string): Row[] {
  const clauses = expr.split(',').map((c) => {
    const [col, op, ...rest] = c.split('.')
    return { col, op, val: rest.join('.') }
  })
  return rows.filter((r) =>
    clauses.some((cl) =>
      (cl.op === 'eq' && String(r[cl.col]) === cl.val) ||
      (cl.op === 'is' && cl.val === 'null' && r[cl.col] == null)
    )
  )
}

function makeQuery(rows: Row[], table?: string) {
  let filtered = [...rows]
  // Writes are applied at the terminal (await / single / maybeSingle), after
  // the filters that follow `.update(...)` / `.delete()` have run — the same
  // order supabase-js applies them. Rows are mutated in place so a later
  // read through the same mock sees the change (booking-extras recompute).
  let pending: { type: 'update'; patch: Row } | { type: 'delete' } | null = null
  const applyPending = () => {
    if (!pending) return
    if (pending.type === 'update') {
      for (const r of filtered) Object.assign(r, pending.patch)
    } else if (table) {
      const gone = new Set(filtered)
      currentTables[table] = (currentTables[table] ?? []).filter((r) => !gone.has(r))
    }
    pending = null
  }

  const builder: any = {
    select() {
      return builder
    },
    update(patch: Row) {
      pending = { type: 'update', patch }
      return builder
    },
    delete() {
      pending = { type: 'delete' }
      return builder
    },
    insert(rowOrRows: Row | Row[]) {
      const inserted = Array.isArray(rowOrRows) ? rowOrRows : [rowOrRows]
      if (table) currentTables[table] = [...(currentTables[table] ?? []), ...inserted]
      filtered = inserted
      return builder
    },
    in(col: string, vals: unknown[]) {
      filtered = filtered.filter((r) => vals.includes(r[col]))
      return builder
    },
    is(col: string, val: unknown) {
      filtered = filtered.filter((r) => (val === null ? r[col] == null : r[col] === val))
      return builder
    },
    not(col: string, op: string, val: unknown) {
      if (op === 'is' && val === null) filtered = filtered.filter((r) => r[col] != null)
      return builder
    },
    eq(col: string, val: any) {
      filtered = filtered.filter((r) => r[col] === val)
      return builder
    },
    lte(col: string, val: string | number) {
      filtered = filtered.filter((r) => r[col] != null && r[col] <= val)
      return builder
    },
    gte(col: string, val: string | number) {
      filtered = filtered.filter((r) => r[col] != null && r[col] >= val)
      return builder
    },
    ilike(col: string, pattern: string) {
      const needle = String(pattern).replace(/%/g, '').toLowerCase()
      filtered = filtered.filter((r) =>
        String(r[col] ?? '').toLowerCase().includes(needle)
      )
      return builder
    },
    contains(col: string, arr: any[]) {
      filtered = filtered.filter(
        (r) => Array.isArray(r[col]) && arr.every((a) => r[col].includes(a))
      )
      return builder
    },
    or(expr: string) {
      filtered = applyOr(filtered, expr)
      return builder
    },
    order(col: string, opts: { ascending?: boolean } = {}) {
      const asc = opts.ascending !== false
      filtered = [...filtered].sort((a, b) => {
        const av = a[col]
        const bv = b[col]
        if (av === bv) return 0
        const cmp = av > bv ? 1 : -1
        return asc ? cmp : -cmp
      })
      return builder
    },
    limit(n: number) {
      filtered = filtered.slice(0, n)
      return builder
    },
    range(from: number, to: number) {
      filtered = filtered.slice(from, to + 1)
      return builder
    },
    // PostgREST's max-rows, when a test opts in (setMockMaxRows): any one
    // response stops there, silently, as the real one does.
    _capped() {
      return maxRows == null ? filtered : filtered.slice(0, maxRows)
    },
    single() {
      applyPending()
      return Promise.resolve(
        filtered.length
          ? { data: filtered[0], error: null }
          : { data: null, error: { message: 'No rows found' } }
      )
    },
    maybeSingle() {
      applyPending()
      return Promise.resolve({ data: filtered[0] ?? null, error: null })
    },
    // Make the builder awaitable: `await query` -> { data: rows[], error: null }
    then(onFulfilled: any, onRejected: any) {
      applyPending()
      return Promise.resolve({ data: builder._capped(), error: null }).then(
        onFulfilled,
        onRejected
      )
    },
  }

  return builder
}

/** Drop-in replacement for supabase-js `createClient`. */
export function createMockClient() {
  return {
    from: (table: string) => makeQuery(currentTables[table] ?? [], table),
  }
}

/** setMockTables + stamp every row with the test tenant. The global rate
 *  catalog is retired: engine queries filter to the tenant's own rows, so a
 *  tenant-less fixture row silently vanishes from every lookup. Rows that
 *  already carry a tenant_id (cross-tenant isolation tests) keep it. */
export function setMockTablesStamped(tables: MockTables): void {
  const stamped: MockTables = {}
  for (const [name, rows] of Object.entries(tables)) {
    stamped[name] = (rows as Array<Record<string, unknown>>).map(r => ({ tenant_id: 'test-tenant', ...r }))
  }
  setMockTables(stamped)
}
