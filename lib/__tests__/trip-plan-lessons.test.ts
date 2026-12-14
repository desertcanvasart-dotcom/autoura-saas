import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { lessonsPrompt, MAX_LESSONS, planLessons, scrubNote } from '@/lib/trip-plans/lessons'

describe('what customers asked to change, for the next first draft', () => {
  it('takes out emails, numbers and links', () => {
    expect(scrubNote('Less driving please, call me on +20 100 123 4567 or ana@mail.com, see www.x.com/a'))
      .toBe('Less driving please, call me on [number] or [email], see [link]')
  })
  it('newest first, each once, short ones dropped, at most 15', () => {
    expect(planLessons(['One more night in Luxor', 'ok', null, 'one more night in luxor', 'Fly, do not drive'])).toEqual(['One more night in Luxor', 'Fly, do not drive'])
    expect(planLessons(Array.from({ length: 30 }, (_, i) => `Change number ${'x'.repeat(i)}`))).toHaveLength(MAX_LESSONS)
  })
  it('the prompt says the request always wins, and is empty with no notes', () => {
    expect(lessonsPrompt([])).toBe('')
    const p = lessonsPrompt(['One more night in Luxor'])
    expect(p).toContain('The request always wins')
    expect(p).toContain('- One more night in Luxor')
  })
  it('only plan drafts ask for them, and only the company\'s own notes are read', () => {
    const route = readFileSync('app/api/pricing-grid/parse/route.ts', 'utf8')
    expect(route).toContain("body.learn === true ? await loadPlanLessons(tenant_id) : []")
    expect(route).toMatch(/from\('trip_plan_sends'\)\.select\('answer_note'\)\s*\.eq\('tenant_id', tenantId\)\.eq\('answer', 'changes'\)/)
    expect(readFileSync('app/trip-plans/new/page.tsx', 'utf8')).toContain("mode: 'structure', learn: true")
    expect(readFileSync('app/pricing-grid/page.tsx', 'utf8')).not.toContain('learn: true')
  })
})
