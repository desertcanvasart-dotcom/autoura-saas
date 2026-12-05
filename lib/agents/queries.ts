// ============================================
// The /api/v1 reads, in SQL, inside the agent's transaction
// ============================================
// Row-level security already limits every query to the agent's company; each
// query ALSO says tenant_id = <the token's company>, so a policy mistake on
// one table can't widen what an agent sees.

import type { PoolClient } from 'pg'
import type { AgentContext, HandlerResult } from './db'
import { fail } from './http'
import {
  V1_RESOURCES, selectList, encodeCursor, decodeCursor, MAX_PAGE, DEFAULT_PAGE,
  type V1Resource, type V1ResourceKey,
} from './resources'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(s: unknown): s is string {
  return typeof s === 'string' && UUID.test(s)
}

function pageSize(url: URL): number {
  const n = Number(url.searchParams.get('limit') ?? DEFAULT_PAGE)
  return Number.isFinite(n) ? Math.min(Math.max(Math.trunc(n), 1), MAX_PAGE) : DEFAULT_PAGE
}

/** GET /api/v1/<resource> — newest first, keyset-paged with ?cursor=. */
export async function listResource(tx: PoolClient, ctx: AgentContext, key: V1ResourceKey, url: URL): Promise<HandlerResult> {
  const r: V1Resource = V1_RESOURCES[key]
  const limit = pageSize(url)
  const params: unknown[] = [ctx.tenantId]
  const where: string[] = ['tenant_id = $1']
  if (r.where) where.push(`(${r.where})`)

  for (const f of r.filters ?? []) {
    const v = url.searchParams.get(f)
    if (v === null) continue
    if (f.endsWith('_id') && !isUuid(v)) return fail(400, 'bad_filter', `${f} must be a UUID.`)
    params.push(v.slice(0, 80))
    where.push(`"${f}"::text = $${params.length}`)
  }

  const rawCursor = url.searchParams.get('cursor')
  const cursor = decodeCursor(rawCursor)
  if (rawCursor && !cursor) return fail(400, 'bad_cursor', 'The cursor is not valid. Start again without it.')
  if (cursor) {
    params.push(cursor.at, cursor.id)
    where.push(`(created_at, id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`)
  }

  params.push(limit + 1)
  const { rows } = await tx.query(
    `select ${selectList(r, ctx.scopes)}, created_at as "__at" from public."${r.table}"
      where ${where.join(' and ')}
      order by created_at desc nulls last, id desc
      limit $${params.length}`,
    params,
  )
  const more = rows.length > limit
  const page = rows.slice(0, limit)
  const last = page[page.length - 1]
  const data = page.map(strip)
  return {
    status: 200,
    body: { data, next_cursor: more && last ? encodeCursor({ created_at: last.__at, id: last.id }) : null },
    recordIds: data.map(d => String(d.id)),
  }
}

/** One row by id from the first of `keys` that has it. */
export async function getResource(tx: PoolClient, ctx: AgentContext, keys: readonly V1ResourceKey[], id: string): Promise<HandlerResult> {
  if (!isUuid(id)) return fail(400, 'bad_id', 'The id must be a UUID.')
  for (const key of keys) {
    const r: V1Resource = V1_RESOURCES[key]
    const where = ['tenant_id = $1', 'id = $2']
    if (r.where) where.push(`(${r.where})`)
    const { rows } = await tx.query(`select ${selectList(r, ctx.scopes)} from public."${r.table}" where ${where.join(' and ')}`, [ctx.tenantId, id])
    if (rows[0]) return { status: 200, body: { data: rows[0] }, recordIds: [id] }
  }
  return fail(404, 'not_found', 'No such record in this company.')
}

function strip(row: Record<string, unknown>): Record<string, unknown> {
  const rest = { ...row }
  delete rest.__at
  return rest
}

/** GET /api/v1/events?after=<id>&types=a,b&limit= — built payloads, oldest first. */
export async function listEvents(tx: PoolClient, ctx: AgentContext, url: URL): Promise<HandlerResult> {
  const afterRaw = url.searchParams.get('after') ?? '0'
  if (!/^\d{1,18}$/.test(afterRaw)) return fail(400, 'bad_after', 'after must be an event id (a whole number).')
  const limit = pageSize(url)
  const types = (url.searchParams.get('types') ?? '').split(',').map(t => t.trim()).filter(Boolean)
  if (types.some(t => !/^[a-z]+\.[a-z_]+$/.test(t))) return fail(400, 'bad_types', 'types is a comma-separated list such as quote.accepted,booking.confirmed.')

  const params: unknown[] = [ctx.tenantId, afterRaw, limit + 1]
  let typeFilter = ''
  if (types.length) {
    params.push(types)
    typeFilter = `and event_type = any($${params.length}::text[])`
  }
  const { rows } = await tx.query<{ id: string; payload: unknown }>(
    `select id::text, payload from public.outbound_event_log
      where company_id = $1 and id > $2::bigint and built_at is not null ${typeFilter}
      order by id limit $3`,
    params,
  )
  const more = rows.length > limit
  const page = rows.slice(0, limit)
  return {
    status: 200,
    body: { data: page.map(r => r.payload), next_after: page.length ? page[page.length - 1].id : afterRaw, has_more: more },
    recordIds: page.map(r => r.id),
  }
}
