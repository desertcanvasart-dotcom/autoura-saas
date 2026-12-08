import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_STAFF_SORT,
  STAFF_VIEW_KEY,
  loadStaffView,
  nextStaffSort,
  parseStaffView,
  saveStaffView,
  sortStaff,
  type StaffSort,
} from '@/lib/team/staff-directory-views'

const person = (name: string, over: Partial<{ role: string; department_id: string | null; is_active: boolean }> = {}) => ({
  name, role: 'staff', department_id: null, is_active: true, ...over,
})

const labels = {
  role: (role: string) => ({ guide: 'Tour Guide', driver: 'Driver', staff: 'Staff' })[role] ?? role,
  // The ids sort the other way round from the names.
  department: (id: string | null) => (id ? { '1': 'Sales', '2': 'Operations' }[id] : undefined),
}

const names = (members: ReturnType<typeof person>[], sort: StaffSort) =>
  sortStaff(members, sort, labels).map(m => m.name)

describe('the remembered view', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('is cards until one is chosen, and for a value it does not know', () => {
    expect(parseStaffView(null)).toBe('cards')
    expect(parseStaffView('kanban')).toBe('cards')
    expect(loadStaffView()).toBe('cards') // no window: the server
  })

  it('comes back after being saved', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, v) },
      },
    })
    saveStaffView('compact')
    expect(store.get(STAFF_VIEW_KEY)).toBe('compact')
    expect(loadStaffView()).toBe('compact')
  })

  it('does not break the page when the browser blocks storage', () => {
    vi.stubGlobal('window', { get localStorage() { throw new Error('blocked') } })
    expect(() => saveStaffView('table')).not.toThrow()
    expect(loadStaffView()).toBe('cards')
  })
})

describe('the table sort', () => {
  it('turns round on the same column and starts A to Z on another', () => {
    const down = nextStaffSort(DEFAULT_STAFF_SORT, 'name')
    expect(down).toEqual({ field: 'name', direction: 'desc' })
    expect(nextStaffSort(down, 'name')).toEqual({ field: 'name', direction: 'asc' })
    expect(nextStaffSort(down, 'role')).toEqual({ field: 'role', direction: 'asc' })
  })

  it('ignores capitals and leaves the given list alone', () => {
    const members = [person('carol'), person('Bob'), person('alice')]
    expect(names(members, { field: 'name', direction: 'asc' })).toEqual(['alice', 'Bob', 'carol'])
    expect(members.map(m => m.name)).toEqual(['carol', 'Bob', 'alice'])
  })

  it('goes by the labels shown, with ties by name', () => {
    const members = [
      person('Zed', { role: 'guide', department_id: '1' }),
      person('Amy', { role: 'guide', department_id: '2' }),
      person('Max', { role: 'driver', department_id: '1' }),
    ]
    expect(names(members, { field: 'role', direction: 'asc' })).toEqual(['Max', 'Amy', 'Zed'])
    expect(names(members, { field: 'role', direction: 'desc' })).toEqual(['Amy', 'Zed', 'Max'])
    expect(names(members, { field: 'department', direction: 'asc' })).toEqual(['Amy', 'Max', 'Zed'])
  })

  it('keeps people with nothing in the column last both ways', () => {
    const members = [person('None'), person('In Sales', { department_id: '1' }), person('In Operations', { department_id: '2' })]
    expect(names(members, { field: 'department', direction: 'asc' })).toEqual(['In Operations', 'In Sales', 'None'])
    expect(names(members, { field: 'department', direction: 'desc' })).toEqual(['In Sales', 'In Operations', 'None'])
  })

  it('puts active people first by status', () => {
    const members = [person('Gone', { is_active: false }), person('Here')]
    expect(names(members, { field: 'status', direction: 'asc' })).toEqual(['Here', 'Gone'])
    expect(names(members, { field: 'status', direction: 'desc' })).toEqual(['Gone', 'Here'])
  })
})
