// The two database functions behind lib/clients/find-or-create-lead, for the
// in-memory databases of these tests. The real ones (migration 555) are tested
// in one-contact-db.test.ts.

type Row = Record<string, unknown>

const digits = (v: unknown) => { const d = String(v ?? '').replace(/\D/g, ''); return d.length >= 8 ? d : null }
const mail = (v: unknown) => String(v ?? '').trim().toLowerCase() || null

export function clientRpc(o: {
  clients: () => Row[]
  /** Saves the new client and gives it back; null: the database refused it. */
  insert?: (row: Row) => Row | null
  calls?: Array<{ name: string; args: Row }>
  fails?: () => boolean
}) {
  return async (name: string, args: Row): Promise<{ data: Row[] | string | null; error: { message: string } | null }> => {
    o.calls?.push({ name, args })
    if (o.fails?.()) return { data: null, error: { message: 'timeout' } }
    // WhatsApp's rules (migration 557): nobody said stop, and they wrote a moment ago.
    if (name === 'note_whatsapp_consent') return { data: 'same', error: null }
    if (name === 'whatsapp_send_state') return { data: [{ last_inbound_at: new Date().toISOString(), elsewhere_at: null, stopped_at: null }], error: null }
    const mine = o.clients().filter(c => c.tenant_id === undefined || c.tenant_id === args.p_tenant_id)
    const email = mail(args.p_email)
    const phone = digits(args.p_phone)
    const found = mine.find(c => email && mail(c.email) === email)
      ?? mine.find(c => phone && [digits(c.phone), digits(c.whatsapp)].includes(phone))
    if (name === 'client_matches') return { data: found ? [found] : [], error: null }
    if (name !== 'find_or_create_client') return { data: null, error: { message: `unexpected ${name}` } }
    if (found) return { data: [{ ...found, created: false }], error: null }
    const row = o.insert?.({ ...(args.p_new as Row), tenant_id: args.p_tenant_id }) ?? null
    return row ? { data: [{ ...row, created: true }], error: null } : { data: null, error: { message: 'nope' } }
  }
}
