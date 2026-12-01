// ============================================
// /api/v1 handlers: one wrapper, one error shape
// ============================================
// Every /api/v1 route is `export const GET = v1(scope, handler)`. The wrapper
// reads the bearer token, runs the handler through withAgent, and answers in
// one shape:
//   200 { data, next_cursor? }      4xx/5xx { error: { code, message } }
// Responses are never cached.

import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import type { PoolClient } from 'pg'
import { withAgent, statusFor, type AgentContext, type AuthFailure, type HandlerResult } from './db'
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

export function v1<P = Record<string, never>>(scope: AgentScope | null, handler: V1Handler<P>) {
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

/** A 4xx from inside a handler. */
export function fail(status: number, code: string, message: string): HandlerResult {
  return { status, body: { error: { code, message } } }
}
