import { describe, it, expect, vi, beforeEach } from 'vitest'

// Every send is kept with the number it left from (migration 567): on the
// shared number that is the proof of whose contact a phone is.

const rows: Array<Record<string, unknown>> = []
let missing = false
vi.mock('@/lib/supabase-server', () => ({
  createAuthenticatedClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
  createAdminClient: () => ({
    from: () => ({
      insert: async (row: Record<string, unknown>) => {
        if (missing && 'from_number' in row) return { error: { code: 'PGRST204', message: "Could not find the 'from_number' column of 'whatsapp_outbound'" } }
        rows.push(row)
        return { error: null }
      },
    }),
  }),
}))
vi.mock('@/lib/usage-enforcement', () => ({ countWhatsAppSent: async () => {} }))
import { recordOutboundWhatsApp } from '@/lib/whatsapp-outbound'

const send = { tenantId: 'co-a', messageSid: 'SM1', to: '+201001234567', body: 'Hello' }
beforeEach(() => { rows.length = 0; missing = false })

describe('the record of a send', () => {
  it('keeps the number it left from', async () => {
    await recordOutboundWhatsApp({ ...send, from: 'whatsapp:+14155238886' })
    expect(rows[0]).toMatchObject({ tenant_id: 'co-a', from_number: '+14155238886' })
  })
  it('says nothing when it is not known', async () => {
    await recordOutboundWhatsApp(send)
    expect(rows[0].from_number).toBeNull()
  })
  it('is still kept where migration 567 is not applied yet', async () => {
    missing = true
    await recordOutboundWhatsApp({ ...send, from: '+14155238886' })
    expect(rows).toHaveLength(1)
    expect(rows[0]).not.toHaveProperty('from_number')
  })
})
