// ============================================
// A WhatsApp window about to close on a customer who waits for us
// ============================================
// WhatsApp takes a normal message for 24 hours after the customer's last one.
// 4 hours before that ends somebody is told, once for each wait; when that
// moment is outside working hours, an hour before the office closes instead
// (owner, 2026-12-27). Always a person, never an agent.

import type { createAdminClient } from '@/lib/supabase-server'
import { lastWorkingEnd, type WorkingHours } from '@/lib/sales/working-hours'
import { WINDOW_HOURS, WINDOW_WARNING_HOURS } from '@/lib/whatsapp-templates'
import { stillHere, tell } from './tell'

type Admin = ReturnType<typeof createAdminClient>

const HOUR = 3600_000

/** When to warn about a customer who last wrote at `wrote`. */
export function warnAt(wrote: Date, hours: WorkingHours, timeZone: string): Date {
  const at = wrote.getTime() + (WINDOW_HOURS - WINDOW_WARNING_HOURS) * HOUR
  const end = lastWorkingEnd(new Date(at), hours, timeZone)
  // Open at that moment, or not open once since they wrote.
  if (end === null || end.getTime() <= wrote.getTime()) return new Date(at)
  return new Date(Math.max(wrote.getTime(), end.getTime() - HOUR))
}

export async function warnClosingWindows(
  admin: Admin, tenantId: string, clock: { now: Date; timeZone: string; hours: WorkingHours },
): Promise<{ warned: number; failed: number }> {
  const out = { warned: 0, failed: 0 }
  const { data, error } = await admin.rpc('whatsapp_windows_closing', { p_tenant_id: tenantId, p_now: clock.now.toISOString() })
  if (error) throw new Error(`WhatsApp windows: ${error.message}`)
  const due = (data ?? []).filter(c => warnAt(new Date(c.last_inbound_at), clock.hours, clock.timeZone) <= clock.now)
  if (!due.length) return out
  const here = await stillHere(admin, tenantId, due.map(c => c.assigned_to))
  for (const c of due) {
    const wait = { conversation_id: c.conversation_id, waiting_since: c.waiting_since }
    // Written first: two runs at once warn once.
    const { error: claim } = await admin.from('whatsapp_window_alerts').insert({ ...wait, tenant_id: tenantId })
    if (claim) {
      if (claim.code !== '23505') { out.failed++; console.error('WhatsApp window warning:', claim.message) }
      continue
    }
    const until = new Date(Date.parse(c.last_inbound_at) + WINDOW_HOURS * HOUR)
      .toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: clock.timeZone })
    const name = c.name || 'A customer'
    try {
      await tell(admin, tenantId, c.assigned_to && here.has(c.assigned_to) ? c.assigned_to : null, {
        key: `wa-window:${c.conversation_id}:${Date.parse(c.waiting_since)}`, type: 'whatsapp_window',
        title: `${name} is waiting on WhatsApp`,
        message: `Answer by ${until}. After that, WhatsApp only takes an approved template.`,
        link: `/inbox?channel=all&id=${c.conversation_id}`,
      })
      out.warned++
    } catch (e) {
      // Nobody heard: tried again at the next run.
      out.failed++
      console.error('WhatsApp window warning:', e instanceof Error ? e.message : e)
      await admin.from('whatsapp_window_alerts').delete().match(wait)
    }
  }
  return out
}
