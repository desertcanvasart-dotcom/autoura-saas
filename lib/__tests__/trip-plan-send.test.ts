import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { cleanDay, type PlanDay } from '@/lib/trip-plans/core'
import {
  makeSnapshot, partyText, planEmailHtml, planLinkExpiresAt, planPageUrl, planWhatsAppText, readSendRequest, readSnapshot,
  snapshotFacts, statusAfterAnswer, statusAfterSend, PLAN_LINK_DAYS,
} from '@/lib/trip-plans/send'
import { isCustomerPath } from '@/lib/customer-page/hosts'

const day = (p: Partial<PlanDay>): PlanDay => ({ ...cleanDay({}), ...p })
const plan = {
  name: 'Egypt in 5 days',
  start_date: '2026-12-26',
  adults: 2,
  child_ages: [17],
  client_name: 'Rabab Saber',
  days: [day({ title: 'Arrival', city: 'Cairo', block_code: 'CAI-ARR' }), day({ title: 'Luxor', city: 'Luxor' })],
}

describe('what the customer is sent', () => {
  it('the snapshot carries the plan and nothing of the office (no block codes, no notes)', () => {
    const s = makeSnapshot(plan, '4-star')
    expect(s).toMatchObject({ name: 'Egypt in 5 days', startDate: '2026-12-26', hotelLevel: '4-star', party: '2 adults and 1 child', firstName: 'Rabab' })
    expect(s.days.every(d => d.block_code === null)).toBe(true)
    expect(Object.keys(s).sort()).toEqual(['days', 'firstName', 'hotelLevel', 'name', 'party', 'startDate'])
    expect(readSnapshot(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
  it('facts: length, dates, places, travellers, hotels', () => {
    expect(snapshotFacts(makeSnapshot(plan, '4-star'))).toEqual([
      { label: 'Length', value: '2 days' },
      { label: 'Dates', value: 'Sat 26 Dec 2026 to Sun 27 Dec 2026' },
      { label: 'Places', value: 'Cairo, Luxor' },
      { label: 'Travellers', value: '2 adults and 1 child' },
      { label: 'Hotels', value: '4-star' },
    ])
    expect(partyText(1, [])).toBe('1 adult')
    expect(partyText(null, [])).toBeNull()
  })
  it('the messages greet, link, and say there is no price yet; email values are escaped', () => {
    const s = makeSnapshot({ ...plan, name: 'A <b>trip</b>' }, null)
    const wa = planWhatsAppText({ snapshot: s, company: 'T2E', pageUrl: 'https://trips.example.org/p/x', pdf: true })
    expect(wa).toContain('Hello Rabab,')
    expect(wa).toContain('https://trips.example.org/p/x')
    expect(wa).toContain('The PDF is attached too.')
    expect(wa).toMatch(/no price yet/)
    const html = planEmailHtml({ snapshot: s, company: 'T2E', pageUrl: 'https://trips.example.org/p/x', pdf: false })
    expect(html).toContain('A &lt;b&gt;trip&lt;/b&gt;')
    expect(html).not.toContain('<b>trip</b>')
  })
  it('the page address and how long it opens', () => {
    expect(planPageUrl('https://trips.example.org/', 'tok')).toBe('https://trips.example.org/p/tok')
    const now = new Date('2026-12-14T00:00:00Z')
    expect(planLinkExpiresAt(now).getTime() - now.getTime()).toBe(PLAN_LINK_DAYS * 86400000)
  })
})

describe('a send request', () => {
  it('needs a channel, what to send, and a real address or number', () => {
    expect(readSendRequest({ channel: 'email', parts: 'both', to: 'a@b.co' }).req).toEqual({ channel: 'email', parts: 'both', to: 'a@b.co', note: null })
    expect(readSendRequest({ channel: 'email', parts: 'both', to: 'a@b' }).error).toBeTruthy()
    expect(readSendRequest({ channel: 'whatsapp', parts: 'page', to: '12' }).error).toBeTruthy()
    expect(readSendRequest({ channel: 'fax' }).error).toBeTruthy()
    expect(readSendRequest({ channel: 'whatsapp', parts: 'zip', to: '+201000000000' }).error).toBeTruthy()
  })
  it('a copied link is always the page, to nobody', () => {
    expect(readSendRequest({ channel: 'link', parts: 'pdf', to: 'x' }).req).toEqual({ channel: 'link', parts: 'page', to: null, note: null })
  })
})

describe('where the plan stands', () => {
  it('sent, then the answer; a priced plan stays priced', () => {
    expect(statusAfterSend('draft')).toBe('sent')
    expect(statusAfterSend('agreed')).toBe('sent')
    expect(statusAfterSend('priced')).toBe('priced')
    expect(statusAfterAnswer('sent', 'agreed')).toBe('agreed')
    expect(statusAfterAnswer('sent', 'changes')).toBe('changes')
    expect(statusAfterAnswer('priced', 'changes')).toBe('priced')
  })
})

describe('wiring and safety', () => {
  const read = (p: string) => readFileSync(p, 'utf8')
  it('the page and its endpoints are public only by token, and private to search', () => {
    const mw = read('middleware.ts')
    expect(mw).toContain("'/p',")
    expect(mw).toContain("'/api/p/',")
    expect(read('lib/seo/token-links.js')).toContain("'/p', ")
    expect(isCustomerPath('/p/abc')).toBe(true)
    expect(isCustomerPath('/api/p/abc/answer')).toBe(true)
  })
  it('every public endpoint loads only a live sending', () => {
    for (const f of ['app/api/p/[token]/view/route.ts', 'app/api/p/[token]/answer/route.ts', 'app/api/p/[token]/pdf/route.ts', 'app/p/[token]/page.tsx']) {
      expect(read(f)).toContain('loadLiveSend(')
    }
    const live = read('lib/trip-plans/send-server.ts')
    expect(live).toContain('isValidShareToken(token)')
    expect(live).toContain('row.revoked_at')
  })
  it('the page and PDF show the snapshot, never the live plan, and no price', () => {
    for (const f of ['app/p/[token]/page.tsx', 'app/api/p/[token]/pdf/route.ts']) {
      expect(read(f)).toContain('readSnapshot(')
      expect(read(f)).not.toContain("from('trip_plans')")
    }
    expect(read('components/pdf/TripPlanPDF.tsx')).not.toMatch(/total|price_|cost|formatMoney/i)
  })
  it('a failed send removes its link; the earlier link closes only after it went', () => {
    const s = read('lib/trip-plans/send-server.ts')
    expect(s).toContain('await undo()')
    expect(s.indexOf("update({ revoked_at")).toBeGreaterThan(s.lastIndexOf('await undo()'))
  })
  it('sending is for staff', () => {
    expect(read('app/api/trip-plans/[id]/send/route.ts')).toContain('gate(true)')
  })
  it('the sendings table keeps browser writes out', () => {
    const sql = read('supabase/migrations/528_trip_plan_sends.sql')
    expect(sql).toContain('REVOKE INSERT, UPDATE, DELETE ON public.trip_plan_sends FROM authenticated')
    expect(sql).toContain('REVOKE ALL ON public.trip_plan_sends FROM anon')
  })
})
