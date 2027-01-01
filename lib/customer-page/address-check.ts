// ============================================
// Is a trip address ready? (Settings → Customer pages)
// ============================================
// A company's trip address ("trips.travel2egypt.org") goes on every link sent
// to its customers once saved (lib/customer-page/hosts.ts). Saving one that
// does not reach this app yet would send customers dead links, so before it
// is saved the server opens https://<address>/api/q/host-check and expects
// this app's answer, naming that same address. That proves the DNS record,
// the domain on Railway and the certificate are all in place.

import { msg } from '@/lib/i18n/core'
import { checkPublicHttpUrl } from '@/lib/ssrf-guard'

export const TRIP_HOST_SERVICE = 'autoura-trip-pages'

export type AddressCheck = { ok: true } | { ok: false; reason: string; text: string }

const NOT_POINTED = msg('{address} points nowhere yet. Its DNS record needs adding first.')
const NOT_READY = msg("{address} can't be opened over https yet. The DNS record, the domain on our side or its certificate isn't ready; this can take up to an hour after the DNS record is added.")
const NOT_US = msg('{address} opens another website, not your Autoura pages. Check its DNS record.')

/** `text` is the reason with {address} still in it, for a screen in another language. */
export async function checkTripAddress(host: string, fetchImpl: typeof fetch = fetch): Promise<AddressCheck> {
  const no = (text: string): AddressCheck => ({ ok: false, reason: text.replace('{address}', host), text })
  const url = `https://${host}/api/q/host-check`
  // The server opens this address: refuse one that points inside a network.
  const safe = await checkPublicHttpUrl(url)
  if (!safe.ok) return no(NOT_POINTED)

  let res: Response
  try {
    res = await fetchImpl(url, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(8000) })
  } catch {
    return no(NOT_READY)
  }
  if (res.status !== 200) return no(NOT_US)
  const body = await res.json().catch(() => null) as { service?: unknown; host?: unknown } | null
  if (body?.service !== TRIP_HOST_SERVICE || body?.host !== host) return no(NOT_US)
  return { ok: true }
}
