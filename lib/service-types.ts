/**
 * The vocabulary for `departments.service_types`.
 *
 * This is not cosmetic. The task generator (lib/tasks/itinerary-tasks.ts)
 * groups an itinerary's services into task categories and sends each task to
 * the department whose service_types claim that category; a category no
 * active department claims gets no task (the generate dialog lists it as
 * skipped). That is why the departments editor offers a fixed multi-select
 * rather than free text.
 *
 * Two groups:
 *
 *  - ROUTABLE — emitted by itinerary_services, so putting one of these on a
 *    department makes that department receive the matching auto-generated
 *    tasks.
 *  - BACK_OFFICE — no itinerary service ever emits these. The seeded
 *    Accounting department carries them (migration 214) and consequently
 *    receives no auto-generated tasks at all. They are kept because they
 *    describe what a department does, and removing them would silently
 *    rewrite the seeded rows.
 */

import { msg } from '@/lib/i18n/core'

export interface ServiceTypeOption {
  value: string
  label: string
  /** Whether an itinerary service can actually emit this type. */
  routable: boolean
}

export const ROUTABLE_SERVICE_TYPES: ServiceTypeOption[] = [
  { value: 'accommodation', label: msg('Accommodation'), routable: true },
  { value: 'cruise', label: msg('Nile cruises'), routable: true },
  { value: 'meal', label: msg('Meals & restaurants'), routable: true },
  { value: 'transportation', label: msg('Transport'), routable: true },
  { value: 'flight', label: msg('Flights'), routable: true },
  { value: 'guide', label: msg('Guides'), routable: true },
  { value: 'entrance', label: msg('Entrance tickets'), routable: true },
  { value: 'airport_service', label: msg('Airport services'), routable: true },
  { value: 'hotel_service', label: msg('Hotel porterage'), routable: true },
  // Boat rides, experiences and the grid's "other" lines.
  { value: 'other', label: msg('Other services'), routable: true },
]

export const BACK_OFFICE_SERVICE_TYPES: ServiceTypeOption[] = [
  { value: 'invoice', label: msg('Invoices'), routable: false },
  { value: 'payment', label: msg('Payments'), routable: false },
  { value: 'commission', label: msg('Commissions'), routable: false },
]

export const ALL_SERVICE_TYPES: ServiceTypeOption[] = [
  ...ROUTABLE_SERVICE_TYPES,
  ...BACK_OFFICE_SERVICE_TYPES,
]

const ALLOWED = new Set(ALL_SERVICE_TYPES.map(t => t.value))

/** service_types entries are snake_case keys at most this long. */
export const SERVICE_TYPE_MAX = 40

/**
 * Normalize a typed service type the way the sanitizer stores it:
 * lowercase, spaces/dashes to underscores, everything else dropped.
 * The CLIENT must use this too (B-item 5) — what the operator sees added
 * to the card must be byte-identical to what the server will keep, or the
 * picker shows a type that routing will never match.
 */
export function normalizeServiceType(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, SERVICE_TYPE_MAX)
}

/**
 * A valid type is a curated one OR any well-formed snake_case key (B-item
 * 5: custom service types). Routing needs no whitelist —
 * the task generator matches whatever the department rows own,
 * so a tenant can route their own service vocabulary (a custom
 * service_category on itinerary services) to a department. The curated
 * lists remain what the picker OFFERS; they no longer bound what it may
 * hold.
 */
export function isValidServiceType(value: string): boolean {
  return ALLOWED.has(value) || /^[a-z][a-z0-9_]*$/.test(value) && value.length <= SERVICE_TYPE_MAX
}

export function serviceTypeLabel(value: string): string {
  return ALL_SERVICE_TYPES.find(t => t.value === value)?.label ?? value
}
