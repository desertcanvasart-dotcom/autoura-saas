import { NextRequest, NextResponse } from 'next/server'
import { bareHost } from '@/lib/customer-page/hosts'
import { TRIP_HOST_SERVICE } from '@/lib/customer-page/address-check'

/**
 * Answers on any address that reaches this app, with the address it was
 * reached on. Settings → Customer pages calls it on a company's trip address
 * before saving it (lib/customer-page/address-check.ts), so an address whose
 * DNS record, Railway domain or certificate is not ready is never put on the
 * links sent to customers. Public and harmless: it says nothing but the host.
 */
export async function GET(request: NextRequest) {
  const host = bareHost(request.headers.get('x-forwarded-host') ?? request.headers.get('host'))
  return NextResponse.json(
    { service: TRIP_HOST_SERVICE, host },
    { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } },
  )
}
