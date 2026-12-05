// ============================================
// Where a webhook may point
// ============================================
// A webhook URL is typed by a company admin and then called by OUR servers,
// so it must not be a way to reach our own network: https only, a public
// hostname, and — checked again at every delivery — every address the name
// resolves to must be public. Without the second check a name could resolve
// to 10.x or the Railway private network after it was saved.

import { lookup } from 'dns/promises'
import { isIP } from 'net'

export type UrlCheck = { ok: true; url: URL } | { ok: false; error: string }

const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal', '.railway.internal', '.home.arpa', '.lan', '.test', '.invalid']

/** Private, loopback, link-local, CGNAT, multicast and reserved ranges. */
export function isPrivateAddress(address: string): boolean {
  const v = isIP(address)
  if (v === 4) {
    const [a, b] = address.split('.').map(Number)
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224
  }
  if (v === 6) {
    const s = address.toLowerCase()
    if (s === '::' || s === '::1') return true
    const mapped = s.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (mapped) return isPrivateAddress(mapped[1])
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(s) || s.startsWith('64:ff9b:') || s.startsWith('2001:db8')
  }
  return true // not an address at all: refuse
}

/** The shape check, done when a URL is saved (no network). */
export function checkWebhookUrl(raw: unknown): UrlCheck {
  if (typeof raw !== 'string' || raw.trim() === '') return { ok: false, error: 'Enter the URL to send events to.' }
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return { ok: false, error: 'That is not a valid URL.' }
  }
  if (url.protocol !== 'https:') return { ok: false, error: 'The URL must start with https://' }
  if (url.username || url.password) return { ok: false, error: 'Put credentials in your receiver, not in the URL.' }
  if (url.port && url.port !== '443') return { ok: false, error: 'Use the standard https port (443).' }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (isIP(host)) {
    if (isPrivateAddress(host)) return { ok: false, error: 'That address is private and cannot receive webhooks.' }
  } else if (host === 'localhost' || !host.includes('.') || BLOCKED_SUFFIXES.some(s => host.endsWith(s))) {
    return { ok: false, error: 'Use a public hostname.' }
  }
  if (raw.length > 2000) return { ok: false, error: 'That URL is too long.' }
  return { ok: true, url }
}

export type Resolver = (host: string) => Promise<string[]>
const systemResolver: Resolver = async host => (await lookup(host, { all: true })).map(a => a.address)

/** The delivery-time check: every resolved address must be public. */
export async function assertPublicDestination(url: URL, resolve: Resolver = systemResolver): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const addresses = isIP(host) ? [host] : await resolve(host)
  if (addresses.length === 0) throw new Error(`${host} does not resolve`)
  const bad = addresses.find(isPrivateAddress)
  if (bad) throw new Error(`${host} resolves to a private address (${bad}); not delivered`)
}
