// ============================================
// "My tasks" — what the Tasks page opens on (seats and tasks, stage C)
// ============================================
// docs/integrations/SEATS-AND-TASKS.md: a person's tasks are the ones
// assigned to them, plus the tasks of seats they hold that nobody has.
// The same rule the database gives staff (457 + 489), applied for everyone
// so an owner or manager can see just their own work too.

export interface Me {
  /** The signed-in person's staff-directory row in this company. */
  team_member_id: string
  /** Seats they hold. */
  seat_ids: string[]
}

export interface TaskWho {
  assigned_to: string | null
  assigned_agent_id?: string | null
  seat_id?: string | null
}

export function isMine(t: TaskWho, me: Me): boolean {
  if (t.assigned_to === me.team_member_id) return true
  return !t.assigned_to && !t.assigned_agent_id && !!t.seat_id && me.seat_ids.includes(t.seat_id)
}

/** The PostgREST `or` filter for the same rule. Ids are UUIDs from our own rows. */
export function mineFilter(me: Me): string {
  const parts = [`assigned_to.eq.${me.team_member_id}`]
  if (me.seat_ids.length) {
    parts.push(`and(assigned_to.is.null,assigned_agent_id.is.null,seat_id.in.(${me.seat_ids.join(',')}))`)
  }
  return parts.join(',')
}

/** Deliverables an agent attached (migration 489/490): where each one opens. */
export type DeliverableType = 'quote' | 'itinerary' | 'booking' | 'intent' | 'draft' | 'document'
export interface Deliverable {
  type: DeliverableType
  id: string
  /** For a quote: which book it is in, filled by GET /api/tasks. */
  quote_kind?: 'b2c' | 'b2b'
}

const LABEL: Record<DeliverableType, string> = {
  quote: 'Quote', itinerary: 'Itinerary', booking: 'Booking', intent: 'Proposal', draft: 'Reply draft', document: 'Document',
}

export function deliverableLink(d: Deliverable): { label: string; href: string | null } {
  const href = d.type === 'itinerary' ? `/itineraries/${d.id}`
    : d.type === 'booking' ? `/bookings/${d.id}`
      : d.type === 'quote' ? `/quotes/${d.quote_kind ?? 'b2c'}/${d.id}`
        : d.type === 'intent' ? '/settings/approvals'
          : d.type === 'draft' ? '/copilot'
            : null
  return { label: LABEL[d.type] ?? 'Link', href }
}

export function parseDeliverables(v: unknown): Deliverable[] {
  if (!Array.isArray(v)) return []
  return v.filter((d): d is Deliverable =>
    !!d && typeof d === 'object' && typeof (d as Deliverable).id === 'string' && (d as Deliverable).type in LABEL)
}
