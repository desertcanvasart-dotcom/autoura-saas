// ============================================
// One HTTP delivery
// ============================================
// Node's https.request rather than fetch, for one reason: its `lookup` hook
// runs at CONNECT time, so the address actually dialled is the one checked.
// A check before fetch could be answered with a public address and the
// connection then made to a private one (DNS rebinding). Redirects are not
// followed (a 3xx is a failure the admin can see), the body read back is
// capped, and the whole attempt has a hard timeout.

import https from 'https'
import { lookup as dnsLookup } from 'dns'
import type { LookupFunction } from 'net'
import { checkWebhookUrl, isPrivateAddress } from './url-safety'

export const DELIVERY_TIMEOUT_MS = 10_000
const MAX_RESPONSE_BYTES = 2048

export interface DeliveryResult {
  ok: boolean
  httpStatus: number | null
  error: string | null
  durationMs: number
}

export type Sender = (url: string, headers: Record<string, string>, body: string) => Promise<DeliveryResult>

/** dns.lookup, refusing any private address. */
const publicOnlyLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, '', 0)
    const list = addresses as unknown as Array<{ address: string; family: number }>
    const bad = list.find(a => isPrivateAddress(a.address))
    if (bad) return callback(new Error(`${hostname} resolves to a private address (${bad.address})`), '', 0)
    if (options && (options as { all?: boolean }).all) return (callback as unknown as (e: null, a: typeof list) => void)(null, list)
    callback(null, list[0].address, list[0].family)
  })
}

export const httpsSender: Sender = (rawUrl, headers, body) => {
  const started = Date.now()
  const done = (ok: boolean, httpStatus: number | null, error: string | null): DeliveryResult =>
    ({ ok, httpStatus, error, durationMs: Date.now() - started })

  const check = checkWebhookUrl(rawUrl)
  if (!check.ok) return Promise.resolve(done(false, null, check.error))

  return new Promise<DeliveryResult>(resolve => {
    let settled = false
    const finish = (r: DeliveryResult) => { if (!settled) { settled = true; resolve(r) } }
    const req = https.request(check.url, {
      method: 'POST',
      headers: { ...headers, 'content-length': String(Buffer.byteLength(body)) },
      lookup: publicOnlyLookup,
      timeout: DELIVERY_TIMEOUT_MS,
    }, res => {
      const status = res.statusCode ?? 0
      let text = ''
      res.setEncoding('utf8')
      res.on('data', (chunk: string) => {
        if (text.length < MAX_RESPONSE_BYTES) text += chunk.slice(0, MAX_RESPONSE_BYTES - text.length)
      })
      res.on('end', () => {
        if (status >= 200 && status < 300) return finish(done(true, status, null))
        const reason = status >= 300 && status < 400 ? 'redirects are not followed' : text.replace(/\s+/g, ' ').trim().slice(0, 200)
        finish(done(false, status, `HTTP ${status}${reason ? `: ${reason}` : ''}`))
      })
      res.on('error', e => finish(done(false, status, e.message)))
    })
    req.on('timeout', () => { req.destroy(new Error(`no answer within ${DELIVERY_TIMEOUT_MS / 1000}s`)) })
    req.on('error', e => finish(done(false, null, e.message)))
    req.end(body)
  })
}
