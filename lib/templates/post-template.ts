import { msg } from '@/lib/i18n/core'

/**
 * Sends a filled message template. When the client asked not to be written to,
 * the route asks whether this is about a trip they booked: only the sender
 * knows. `ask` shows the question; without a yes nothing goes.
 */
export async function postTemplate(body: Record<string, unknown>, ask: (question: string) => Promise<boolean>): Promise<{ ok: boolean; cancelled?: true; error?: string }> {
  const post = async (extra: Record<string, unknown> = {}) => {
    const res = await fetch('/api/templates/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ...extra }),
    })
    return { ok: res.ok, data: await res.json().catch(() => null) }
  }
  let r = await post()
  if (!r.ok && r.data?.code === 'asked_to_stop') {
    if (!(await ask(r.data.error))) return { ok: false, cancelled: true }
    r = await post({ about_their_trip: true })
  }
  return r.ok ? { ok: true } : { ok: false, error: r.data?.error || msg('Failed to send message') }
}
