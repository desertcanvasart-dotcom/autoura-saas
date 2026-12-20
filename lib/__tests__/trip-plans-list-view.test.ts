import { describe, expect, it } from 'vitest'
import { readPlanPageSize, readPlanView } from '@/lib/trip-plans/list-view'

describe('trip plans list view', () => {
  it('keeps a known view and falls back to cards', () => {
    expect(readPlanView('table')).toBe('table')
    expect(readPlanView('compact')).toBe('compact')
    expect(readPlanView('cards')).toBe('cards')
    expect(readPlanView(null)).toBe('cards')
    expect(readPlanView('grid')).toBe('cards')
  })

  it('keeps a known page size and falls back to 25', () => {
    expect(readPlanPageSize('50')).toBe(50)
    expect(readPlanPageSize('7')).toBe(25)
    expect(readPlanPageSize(null)).toBe(25)
  })
})
