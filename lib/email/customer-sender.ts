// ============================================
// Who an email is really from — the customer behind a website form
// ============================================
// A website lead arrives From the company's own concierge address
// ("Travel2Egypt Concierge <concierge@travel2egypt.org>") with the customer
// in Reply-To — Gmail's Reply goes to the customer for that reason. Parse and
// "Link to client" read From, so the Pricing Grid opened for "Travel2Egypt
// Concierge" and matched no client (2026-12-06).
//
// The customer is the Reply-To when it names a different address than From;
// otherwise From. Pure: the inbox and the tests share it.

/** "Name <a@b.c>" → { name, email }; a bare address has no name. */
export function parseAddress(header: string | null | undefined): { name: string | null; email: string } | null {
  const first = String(header ?? '').split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)[0]?.trim()
  if (!first) return null
  const angled = first.match(/^(.*?)<([^>]+)>\s*$/)
  const email = (angled ? angled[2] : first).trim().replace(/^mailto:/i, '')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null
  const name = angled ? angled[1].trim().replace(/^"|"$/g, '').trim() || null : null
  return { name, email }
}

/** The customer an email comes from: Reply-To when it differs from From, else From. */
export function customerSender(from: string | null | undefined, replyTo: string | null | undefined): { name: string; email: string } {
  const f = parseAddress(from)
  const r = parseAddress(replyTo)
  if (r && r.email.toLowerCase() !== f?.email.toLowerCase()) {
    return { name: r.name || r.email, email: r.email }
  }
  return { name: f?.name || f?.email || String(from ?? ''), email: f?.email || String(from ?? '') }
}
