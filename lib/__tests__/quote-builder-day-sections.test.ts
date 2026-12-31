// A day in the Quote Builder is two sections with their own title bar and
// total: the group's shared costs, and each person's (owner, 2026-12-30: they
// read as one block).
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { GROUP_SLOTS, PP_SLOTS, SLOT_DEFINITIONS } from '@/app/pricing-grid/types'

const day = readFileSync('app/pricing-grid/components/DayRow.tsx', 'utf8')

describe('the two sections of a day', () => {
  it('every service is in exactly one of them', () => {
    expect([...GROUP_SLOTS, ...PP_SLOTS].map(s => s.slotId).sort()).toEqual(SLOT_DEFINITIONS.map(s => s.slotId).sort())
  })
  it('each shows its own services with its own total', () => {
    expect(day).toMatch(/section\('group', t\('Shared by the group'\),.*calc\.groupTotal.*GROUP_SLOTS\)/)
    expect(day).toMatch(/section\('per-person', party \? t\('For each adult'\) : t\('For each person'\),.*calc\.perPersonTotal.*PP_SLOTS\)/)
  })
  it('they do not share a colour', () => {
    const [group, person] = [...day.matchAll(/\{ bar: '([^']+)', column: '([^']+)' \}/g)]
    expect(group[1]).not.toBe(person[1])
    expect(group[2]).not.toBe(person[2])
  })
})
