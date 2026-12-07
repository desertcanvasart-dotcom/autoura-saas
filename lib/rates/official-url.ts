// An entrance fee's official price page (entrance_fees.official_url, 513).

/**
 * The field for a rate write: nothing when the client did not send it (so a
 * database without migration 513 is never asked for the column), null when it
 * was cleared, else a checked web address. It is shown to customers as a link,
 * so anything but http(s) is refused.
 */
export function officialUrlWriteField(body: Record<string, unknown> | null | undefined):
  | { ok: true; fields: { official_url?: string | null } }
  | { ok: false; error: string } {
  if (!body || body.official_url === undefined) return { ok: true, fields: {} }
  const raw = body.official_url
  if (raw === null || (typeof raw === 'string' && !raw.trim())) return { ok: true, fields: { official_url: null } }
  const error = 'The official price page must be a full web address, starting with https:// or http://'
  if (typeof raw !== 'string' || raw.length > 2000) return { ok: false, error }
  try {
    const url = new URL(raw.trim())
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) return { ok: false, error }
    return { ok: true, fields: { official_url: url.href } }
  } catch {
    return { ok: false, error }
  }
}

/** What the form sends: the field only when it changed. */
export function officialUrlPatch(value: string, stored: string | null | undefined): { official_url?: string | null } {
  const next = value.trim()
  return next === (stored ?? '') ? {} : { official_url: next || null }
}
