import { describe, it, expect } from 'vitest'
import { clientMetadata, isOwnAddress, loadOwnAddresses } from '@/lib/email/own-address'

describe('is this address the agency\'s own?', () => {
  const own = {
    mailboxes: ['info@travel2egypt.com'],
    configured: ['reservations@partner-office.com'],
    people: ['rabab.saber85@gmail.com', 'Adham <adham@travel2egypt.com>'],
  }
  it('a team member\'s own email, on a public provider, is the office\'s', () => {
    expect(isOwnAddress(own, 'rabab.saber85@gmail.com')).toBe(true)
    expect(isOwnAddress(own, 'Rabab Saber <RABAB.SABER85@gmail.com>')).toBe(true)
  })
  it('the connected mailbox, its domain, and the configured office addresses', () => {
    expect(isOwnAddress(own, 'info@travel2egypt.com')).toBe(true)
    expect(isOwnAddress(own, 'hello@travel2egypt.com')).toBe(true)
    expect(isOwnAddress(own, 'reservations@partner-office.com')).toBe(true)
  })
  it('a client on gmail.com is a client', () => {
    expect(isOwnAddress(own, 'tersa.smith@gmail.com')).toBe(false)
    expect(isOwnAddress(own, '')).toBe(false)
  })
})

describe('the client the AI read from a request', () => {
  const own = async () => ({ mailboxes: ['hello@agency.example'], configured: [], people: [] })
  const text = 'From: Agency <info@agency.example>\nAnna, anna@example.com, two people'
  it('keeps the customer\'s address; drops the company\'s own and a made-up one', async () => {
    expect(await clientMetadata({ clientName: 'Anna', clientEmail: ' Anna@example.com ' }, text, own)).toEqual({ clientName: 'Anna', clientEmail: 'Anna@example.com' })
    expect(await clientMetadata({ clientName: 'Anna', clientEmail: 'info@agency.example' }, text, own)).toEqual({ clientName: 'Anna', clientEmail: null })
    expect(await clientMetadata({ clientEmail: 'anna.rossi@example.com' }, text, own)).toEqual({ clientEmail: null })
    expect(await clientMetadata(null, text, own)).toEqual({})
  })
})

describe('where the company\'s own addresses come from', () => {
  it('every connected mailbox, the contact email, the office list and the team — of this company only', async () => {
    const asked: string[] = []
    const db = (tables: Record<string, unknown>) => ({
      from: (table: string) => {
        const q = {
          select: () => q,
          eq: (column: string, value: string) => { asked.push(`${table}.${column}=${value}`); return q },
          maybeSingle: async () => ({ data: tables[table] }),
          then: (done: (r: unknown) => void) => done({ data: tables[table] }),
        }
        return q
      },
    }) as unknown as Parameters<typeof loadOwnAddresses>[0]
    const own = await loadOwnAddresses(
      db({ team_members: [{ email: 'sara@gmail.com' }], tenants: { office_email_addresses: ['desk@other.example'], contact_email: 'info@agency.example' } }),
      't1', { id: 'u1', email: 'me@gmail.com' },
      db({ gmail_tokens: [{ email: 'agency.one@gmail.com' }, { email: 'agency.two@gmail.com' }] }),
    )
    expect(asked).toEqual(['team_members.tenant_id=t1', 'tenants.id=t1', 'gmail_tokens.tenant_id=t1'])
    for (const a of ['sara@gmail.com', 'me@gmail.com', 'desk@other.example', 'concierge@agency.example', 'agency.one@gmail.com', 'agency.two@gmail.com']) expect(isOwnAddress(own, a), a).toBe(true)
    expect(isOwnAddress(own, 'anna@gmail.com')).toBe(false)
  })
})
