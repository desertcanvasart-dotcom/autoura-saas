import { describe, it, expect } from 'vitest'
import { EVENT_CATALOGUE } from '@/lib/events/catalogue'
import { READABLE_TABLES } from '@/lib/events/store'

// The events worker reads an event's own row to build it, and may read only
// the tables in READABLE_TABLES. Migration 490 added task events without
// adding `tasks` there, so every task event was set aside with "events may
// not read tasks" (found in the live check, 2026-12-03).
describe('the events worker can read every table an event comes from', () => {
  it('each catalogue table is readable', () => {
    const tables = [...new Set(Object.values(EVENT_CATALOGUE).flatMap(d => d.tables as readonly string[]))]
    expect(tables.filter(t => !READABLE_TABLES.has(t))).toEqual([])
  })
})
