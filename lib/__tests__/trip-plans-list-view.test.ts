import { describe, expect, it } from 'vitest'
import { readPlanView } from '@/lib/trip-plans/list-view'

describe('trip plans list view', () => {
  it('keeps a known view and falls back to cards', () => {
    expect(readPlanView('table')).toBe('table')
    expect(readPlanView('compact')).toBe('compact')
    expect(readPlanView('cards')).toBe('cards')
    expect(readPlanView(null)).toBe('cards')
    expect(readPlanView('grid')).toBe('cards')
  })
})
