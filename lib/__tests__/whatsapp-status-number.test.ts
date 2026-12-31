import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Settings → WhatsApp says the number a send really goes from. It said
// "Fully Configured (shared platform number)" to a company that had just
// disconnected, whose sends are refused.

let tenant: { whatsapp_number: string | null; whatsapp_shared_number: boolean }
let dbError: { message: string } | null
vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({ error: null, status: 200, tenant_id: 'nile' }),
  createAdminClient: () => {
    const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: dbError ? null : tenant, error: dbError }) }
    return { from: () => q }
  },
}))
let connection: { number: string } | null
vi.mock('@/lib/whatsapp-connection', () => ({ connectionForTenant: async () => connection, connectionToken: () => 'token' }))

import { GET } from '@/app/api/whatsapp/status/route'
const status = async () => (await GET()).json()

beforeEach(() => {
  tenant = { whatsapp_number: null, whatsapp_shared_number: false }
  dbError = null
  connection = null
  for (const [k, v] of Object.entries({ TWILIO_WHATSAPP_FROM: 'whatsapp:+201000000009', TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 'x', WHATSAPP_PROVIDER: '', META_WHATSAPP_NUMBERS: '' })) vi.stubEnv(k, v)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('the WhatsApp status of a company', () => {
  it('without a number has none, and is never shown the shared one', async () => {
    const s = await status()
    expect(s).toMatchObject({ configured: false, no_number: true, own_number: false, whatsapp_number: '' })
    expect(JSON.stringify(s)).not.toContain('0009')
  })
  it('still on the shared number is shown it', async () => {
    tenant.whatsapp_shared_number = true
    expect(await status()).toMatchObject({ configured: true, own_number: false, whatsapp_number: '+201000000009' })
  })
  it('with its own number is shown that', async () => {
    tenant.whatsapp_number = '+201000000001'
    expect(await status()).toMatchObject({ configured: true, own_number: true, whatsapp_number: '+201000000001' })
  })
  it('connected at Meta is shown its connection', async () => {
    connection = { number: '+201000000002' }
    expect(await status()).toMatchObject({ configured: true, own_account: true, whatsapp_number: '+201000000002' })
  })
  it('that could not be read is not told it has no number', async () => {
    dbError = { message: 'down' }
    const s = await status()
    expect(s.configured).toBe(false)
    expect(s.no_number).toBeUndefined()
  })
})
