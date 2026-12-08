// The Staff Directory's three views (the app's usual Table / Cards / Compact),
// the choice kept per browser, and the table's sorting.

export const STAFF_VIEWS = ['table', 'cards', 'compact'] as const
export type StaffView = (typeof STAFF_VIEWS)[number]

export const DEFAULT_STAFF_VIEW: StaffView = 'cards'
export const STAFF_VIEW_KEY = 'autoura:staff-directory-view'

/** Anything that is not one of the three views is the default. */
export function parseStaffView(saved: string | null | undefined): StaffView {
  return STAFF_VIEWS.find(v => v === saved) ?? DEFAULT_STAFF_VIEW
}

export function loadStaffView(): StaffView {
  if (typeof window === 'undefined') return DEFAULT_STAFF_VIEW
  try { return parseStaffView(window.localStorage.getItem(STAFF_VIEW_KEY)) } catch { return DEFAULT_STAFF_VIEW }
}

export function saveStaffView(view: StaffView): void {
  try { window.localStorage.setItem(STAFF_VIEW_KEY, view) } catch { /* storage blocked */ }
}

export type StaffSortField = 'name' | 'role' | 'department' | 'status'
export interface StaffSort {
  field: StaffSortField
  direction: 'asc' | 'desc'
}

export const DEFAULT_STAFF_SORT: StaffSort = { field: 'name', direction: 'asc' }

/** A click on a column: the same one turns round, another starts A to Z. */
export function nextStaffSort(current: StaffSort, field: StaffSortField): StaffSort {
  return current.field === field
    ? { field, direction: current.direction === 'asc' ? 'desc' : 'asc' }
    : { field, direction: 'asc' }
}

interface SortableMember {
  name: string | null
  role: string
  department_id: string | null
  is_active: boolean
}

/**
 * Sorts by what the column shows (labels, not ids). People with nothing in the
 * column stay at the end in both directions; ties go by name, A to Z.
 */
export function sortStaff<T extends SortableMember>(
  members: T[],
  sort: StaffSort,
  labels: {
    role: (role: string) => string
    department: (id: string | null) => string | undefined
  }
): T[] {
  const value = (m: T): string => {
    switch (sort.field) {
      case 'role': return labels.role(m.role)
      case 'department': return labels.department(m.department_id) ?? ''
      case 'status': return m.is_active ? 'Active' : 'Inactive'
      default: return m.name ?? ''
    }
  }
  const compare = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' })
  const turn = sort.direction === 'asc' ? 1 : -1

  return [...members].sort((a, b) => {
    const aValue = value(a)
    const bValue = value(b)
    if (!aValue !== !bValue) return aValue ? -1 : 1
    return turn * compare(aValue, bValue) || compare(a.name ?? '', b.name ?? '')
  })
}
