// ============================================
// /api/v1 handlers: one wrapper, one error shape
// ============================================
// Every /api/v1 route is `export const GET = v1(scope, handler)`. The wrapper
// reads the bearer token, runs the handler through withAgent, and answers in
// one shape:
//   200 { data, next_cursor? }      4xx/5xx { error: { code, message } }
// Responses are never cached.

import { NextResponse } from 'next/server'
import { createHash, randomUUID } from 'crypto'
import type { PoolClient } from 'pg'
import { withAgent, statusFor, type AgentContext, type AuthFailure, type HandlerResult, type WriteKey } from './db'
import { bearerAgentToken, hashAgentToken } from './tokens'
import type { AgentScope } from './scopes'

const MESSAGES: Record<AuthFailure, string> = {
  missing_token: 'Send the agent token as "Authorization: Bearer aut_agent_…".',
  unknown_token: 'This token is not recognised.',
  revoked: 'This token was revoked.',
  expired: 'This token has expired. Make a new one under Settings › Agents.',
  agent_suspended: 'This agent is suspended.',
  agents_disabled: 'Agents are not switched on for this company.',
  rate_limited: 'Too many requests for this token. Slow down and retry after a minute.',
  write_limited: 'This token has used its writes for this hour. Retry later.',
  missing_scope: 'This token does not have the permission this call needs.',
  not_configured: 'The agent API is not set up on this server yet.',
  membership: 'This agent is no longer a member of the company.',
}

export function v1Error(status: number, code: string, message: string, requestId: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status, headers: headers(requestId) })
}

function headers(requestId: string): Record<string, string> {
  return { 'Cache-Control': 'no-store', 'X-Request-Id': requestId }
}

export type V1Handler<P> = (tx: PoolClient, ctx: AgentContext, req: Request, params: P) => Promise<HandlerResult>

export function v1<P = Record<string, never>>(scope: AgentScope | readonly AgentScope[] | null, handler: V1Handler<P>) {
  return async (req: Request, routeCtx: { params: Promise<P> }): Promise<NextResponse> => {
    const requestId = randomUUID()
    const url = new URL(req.url)
    const params = (await routeCtx?.params) ?? ({} as P)
    const outcome = await withAgent(
      bearerAgentToken(req.headers.get('authorization')),
      scope,
      { method: req.method, route: url.pathname },
      (tx, ctx) => handler(tx, ctx, req, params),
      hashAgentToken,
    ).catch(e => ({ kind: 'error' as const, message: (e as Error).message }))

    if (outcome.kind === 'refused') {
      const status = statusFor(outcome.reason)
      const res = v1Error(status, outcome.reason, MESSAGES[outcome.reason], requestId)
      if (status === 429) res.headers.set('Retry-After', '60')
      return res
    }
    if (outcome.kind === 'error') {
      console.error(`[v1] ${req.method} ${url.pathname} ${requestId}:`, outcome.message)
      return v1Error(500, 'server_error', 'Something went wrong. Quote the X-Request-Id if you report it.', requestId)
    }
    return NextResponse.json(outcome.result.body, { status: outcome.result.status, headers: headers(requestId) })
  }
}

export type V1WriteHandler<P> = (tx: PoolClient, ctx: AgentContext, body: Record<string, unknown>, params: P, req: Request) => Promise<HandlerResult>

const MAX_BODY = 64 * 1024

/**
 * A write (Phase 3). The request must carry an Idempotency-Key and a JSON
 * object body; the key and a hash of method + path + body make a retry safe.
 * A replayed answer carries `Idempotent-Replayed: true`.
 */
export function v1Write<P = Record<string, never>>(scope: AgentScope | readonly AgentScope[], handler: V1WriteHandler<P>) {
  return async (req: Request, routeCtx: { params: Promise<P> }): Promise<NextResponse> => {
    const requestId = randomUUID()
    const url = new URL(req.url)
    const params = (await routeCtx?.params) ?? ({} as P)
    const key = (req.headers.get('idempotency-key') ?? '').trim()
    if (!key || key.length > 200) {
      return v1Error(400, 'missing_idempotency_key', 'Every write needs an Idempotency-Key header (1–200 characters), unique per intended change.', requestId)
    }
    const raw = await req.text()
    if (raw.length > MAX_BODY) return v1Error(413, 'too_large', 'The request body is over 64 KB.', requestId)
    let body: Record<string, unknown> = {}
    if (raw.trim()) {
      try {
        const parsed = JSON.parse(raw)
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('not an object')
        body = parsed
      } catch {
        return v1Error(400, 'bad_json', 'The body must be a JSON object.', requestId)
      }
    }
    const write: WriteKey = { key, hash: createHash('sha256').update(`${req.method} ${url.pathname}\n${raw}`).digest('hex') }

    const outcome = await withAgent(
      bearerAgentToken(req.headers.get('authorization')),
      scope,
      { method: req.method, route: url.pathname },
      (tx, ctx) => handler(tx, ctx, body, params, req),
      hashAgentToken,
      write,
    ).catch(e => ({ kind: 'error' as const, message: (e as Error).message }))

    if (outcome.kind === 'refused') {
      const status = statusFor(outcome.reason)
      const res = v1Error(status, outcome.reason, MESSAGES[outcome.reason], requestId)
      if (status === 429) res.headers.set('Retry-After', outcome.reason === 'write_limited' ? '3600' : '60')
      return res
    }
    if (outcome.kind === 'error') {
      console.error(`[v1] ${req.method} ${url.pathname} ${requestId}:`, outcome.message)
      return v1Error(500, 'server_error', 'Something went wrong; nothing was changed. Retry with the same Idempotency-Key, or quote the X-Request-Id.', requestId)
    }
    const res = NextResponse.json(outcome.result.body, { status: outcome.result.status, headers: headers(requestId) })
    if (outcome.result.replayed) res.headers.set('Idempotent-Replayed', 'true')
    return res
  }
}

/** A 4xx from inside a handler. */
export function fail(status: number, code: string, message: string): HandlerResult {
  return { status, body: { error: { code, message } } }
}
