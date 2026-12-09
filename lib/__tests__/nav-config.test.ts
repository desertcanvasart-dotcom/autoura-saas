import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { ROUTE_PERMISSIONS, permissionRouteFor } from '@/middleware'
import {
  MAIN_NAV,
  SETTINGS_NAV,
  SETTINGS_LINK,
  JUMP_ONLY_PAGES,
  RATE_GROUPS,
  mainNavFor,
  settingsNavFor,
  activeHref,
  settingsItems,
  inSettingsArea,
  settingsEntryFor,
} from '@/lib/nav/config'
import { jumpEntriesFor, rankJump } from '@/components/nav/CommandPalette'
import type { PermissionRole } from '@/lib/roles'

// ============================================
// The navigation is one config (lib/nav/config.ts), and the server agrees
// with it: a link is never shown to a role the middleware turns away, and
// the pages hidden from a role are closed to it by URL too.
// ============================================

const ROLES: PermissionRole[] = ['admin', 'manager', 'member', 'viewer']
const gate = (p: string) => ROUTE_PERMISSIONS[permissionRouteFor(p.split('?')[0]) ?? ''] ?? null

/** Does app/ serve this path? (a page.tsx, allowing [param] folders) */
function pageExists(href: string): boolean {
  const parts = href.split('?')[0].split('/').filter(Boolean)
  const walk = (dir: string, i: number): boolean => {
    if (i === parts.length) return existsSync(path.join(dir, 'page.tsx'))
    const exact = path.join(dir, parts[i])
    if (existsSync(exact) && walk(exact, i + 1)) return true
    return false
  }
  return walk(path.join(process.cwd(), 'app'), 0)
}

const everyEntry = [
  ...MAIN_NAV.flatMap(s => s.items),
  SETTINGS_LINK,
  ...SETTINGS_NAV.flatMap(settingsItems),
  ...JUMP_ONLY_PAGES,
]

describe('the main sidebar', () => {
  // The menu the operator approved on 2026-10-31: the first cut (27 links)
  // hid pages used every day, so Communicate and each finance list are back
  // in the sidebar.
  const linksFor = (r: PermissionRole) => mainNavFor(r).flatMap(s => s.items).map(i => i.href)

  // Entered once a season, then left (operator, 2026-12-08).
  it('has no rate sheet; they are in Settings › Rates, for managers and admins', () => {
    const rates = settingsNavFor('manager').find(g => g.key === 'rates')!
    expect(rates.items.map(i => i.href)).toEqual(['/rates', '/rates/check'])
    expect(rates.groups?.map(g => g.title)).toEqual(RATE_GROUPS.map(g => g.title))
    for (const r of ROLES) {
      expect(linksFor(r).filter(h => h.startsWith('/rates') && h !== '/rates/extras')).toEqual([])
      const sheets = settingsNavFor(r).flatMap(settingsItems).map(i => i.href).filter(h => h.startsWith('/rates/') && h !== '/rates/check')
      expect(sheets, r).toEqual(r === 'admin' || r === 'manager' ? RATE_GROUPS.flatMap(g => g.categories.map(c => `/rates/${c.slug}`)) : [])
    }
  })

  it('Suppliers is with the Contacts', () => {
    expect(mainNavFor('manager').find(s => s.key === 'contacts')!.items.map(i => i.label)).toEqual(['Clients', 'Partners', 'Suppliers', 'Team'])
    expect(mainNavFor('member').find(s => s.key === 'contacts')!.items.map(i => i.label)).toEqual(['Clients'])
  })

  it('the rate sheets open inside the Settings area; Extras, a product, does not', () => {
    for (const p of ['/settings', '/settings/team', '/rates', '/rates/check', '/rates/hotels/read-sheet', '/publish', '/publish/look', '/publish/pages/x']) expect(inSettingsArea(p), p).toBe(true)
    for (const p of ['/rates/extras', '/suppliers', '/dashboard', '/ratesheet', '/publishing']) expect(inSettingsArea(p), p).toBe(false)
    const items = SETTINGS_NAV.flatMap(settingsItems)
    expect(activeHref(items, '/rates/check')).toBe('/rates/check')
    expect(activeHref(items, '/rates/hotels/read-sheet')).toBe('/rates/hotels')
    expect(activeHref(items, '/rates')).toBe('/rates')
  })

  it('Communicate holds the Inbox and each channel; every finance list has its own link', () => {
    const comm = mainNavFor('member').find(s => s.key === 'communicate')!.items.map(i => i.label)
    expect(comm).toEqual(['Inbox', 'Email', 'WhatsApp', 'Leads', 'Copilot', 'Message templates'])
    for (const h of ['/invoices?tab=unpaid', '/payments?tab=receipts', '/supplier-bills?tab=payables', '/supplier-bills']) expect(linksFor('admin')).toContain(h)
    expect(linksFor('member')).toContain('/payments?tab=receipts')
    expect(linksFor('member')).not.toContain('/invoices?tab=unpaid')
  })

  it('the only setup pages in it are Message templates and Team', () => {
    expect(linksFor('admin').filter(h => h.startsWith('/settings')).sort()).toEqual(['/settings/message-templates', '/settings/staff-directory'])
  })

  it('the Sales board is first in Sell, only where the company has it on', () => {
    const sell = (on: boolean) => mainNavFor('member', { sales_board: on }).find(x => x.key === 'sell')!.items.map(i => i.label)
    expect(sell(true)[0]).toBe('Sales board')
    expect(sell(false)).not.toContain('Sales board')
    const jumps = (salesBoard: boolean) => jumpEntriesFor('member', { salesBoard }).some(e => e.href === '/sales-board')
    expect([jumps(true), jumps(false)]).toEqual([true, false])
  })

  it('an empty section is dropped for a role', () => {
    for (const r of ROLES) for (const s of mainNavFor(r)) expect(s.items.length).toBeGreaterThan(0)
    expect(settingsNavFor('member').map(g => g.key)).not.toContain('rates')
  })

  it('the longest matching link is the current page', () => {
    const items = MAIN_NAV.flatMap(s => s.items)
    expect(activeHref(items, '/tours/manage/abc')).toBe('/tours/manage')
    expect(activeHref(items, '/tours/123')).toBe('/tours')
    expect(activeHref(items, '/airport-staff')).toBe('/suppliers')
    expect(activeHref(items, '/suppliers')).toBe('/suppliers')
    expect(activeHref(items, '/suppliers', 'tab=network')).toBe('/suppliers')
    expect(activeHref(items, '/suppliers', 'supplier=abc&tab=documents')).toBe('/suppliers')
    expect(activeHref(items, '/supplier-bills')).toBe('/supplier-bills')
    expect(activeHref(items, '/supplier-bills', 'tab=payables')).toBe('/supplier-bills?tab=payables')
    expect(activeHref(items, '/supplier-invoices/abc')).toBe('/supplier-bills')
    expect(activeHref(items, '/invoices')).toBe('/invoices')
    expect(activeHref(items, '/invoices', 'tab=unpaid')).toBe('/invoices?tab=unpaid')
    expect(activeHref(items, '/payments')).toBe('/payments')
    expect(activeHref(items, '/payments', 'tab=receipts')).toBe('/payments?tab=receipts')
    expect(activeHref(items, '/nowhere')).toBeNull()
  })

  it('links sharing a page are told apart by the query', () => {
    const items = MAIN_NAV.flatMap(s => s.items)
    expect(activeHref(items, '/inbox', '')).toBe('/inbox?channel=all')
    expect(activeHref(items, '/inbox', 'channel=all')).toBe('/inbox?channel=all')
    expect(activeHref(items, '/inbox', 'channel=email')).toBe('/inbox?channel=email')
    expect(activeHref(items, '/inbox', 'channel=whatsapp&id=3')).toBe('/inbox?channel=whatsapp')
  })
})

describe('the Settings area', () => {
  it('everyone has the Account group', () => {
    for (const r of ROLES) expect(settingsNavFor(r)[0]?.key).toBe('account')
  })

  it('admin-only pages are hidden from managers and staff', () => {
    for (const r of ['manager', 'member'] as PermissionRole[]) {
      const hrefs = settingsNavFor(r).flatMap(settingsItems).map(i => i.href)
      for (const item of SETTINGS_NAV.flatMap(settingsItems).filter(i => i.adminOnly)) {
        expect(hrefs, `${item.href} for ${r}`).not.toContain(item.href)
      }
    }
  })

  it('every entry but the rate sheets lives under /settings, with a description for its header', () => {
    for (const item of SETTINGS_NAV.flatMap(settingsItems)) {
      expect(inSettingsArea(item.href), item.href).toBe(true)
      // The rate sheets write their own headers.
      if (item.href.startsWith('/rates')) { expect(item.description, item.href).toBeUndefined(); continue }
      expect(item.description?.length, item.href).toBeGreaterThan(10)
    }
    expect(settingsEntryFor('/settings/billing/plans')?.item.label).toBe('Billing & plan')
    expect(settingsEntryFor('/settings/email-signatures')?.item.label).toBe('Email & signature')
  })

  it('one name per concept', () => {
    const labels = everyEntry.map(e => e.label)
    expect(labels).toContain('Seasonal premiums')
    expect(labels).toContain('Team & roles')
    expect(labels).toContain('Vocabulary')
    for (const old of ['Demand calendar', 'Manage seasons', 'User Management', 'Your Vocabulary', 'Rates Hub']) {
      expect(labels).not.toContain(old)
    }
  })
})

describe('the server agrees with the navigation', () => {
  it('every entry opens for each role it is shown to', () => {
    for (const e of everyEntry) {
      const g = gate(e.href)
      if (!g) continue // no rule = open to every signed-in role
      for (const r of e.roles) expect(g, `${e.href} shown to ${r}`).toContain(r)
    }
  })

  // Hidden from staff's sidebar, yet opened by staff from inside their own
  // work: an itinerary from its booking, a contract or receipt from Payments,
  // a tour from the Quote Builder. The page itself is the gate there.
  const OPENED_FROM_OTHER_PAGES = new Set(['/itineraries', '/documents', '/tours'])

  it('an entry hidden from staff or managers is closed to them by URL', () => {
    for (const e of everyEntry) {
      const g = gate(e.href)
      for (const r of ['member', 'manager'] as PermissionRole[]) {
        if (e.roles.includes(r)) continue
        if (r === 'member' && OPENED_FROM_OTHER_PAGES.has(e.href)) continue
        // A tab of a merged page (?tab=): the page is open, the tab's own
        // API refuses the role, and the page does not offer the tab.
        if (e.href.includes('?')) continue
        expect(g, `${e.href} has no rule but is hidden from ${r}`).not.toBeNull()
        expect(g, `${e.href} open to ${r} by URL`).not.toContain(r)
      }
    }
  })

  it('every entry points at a real page', () => {
    for (const e of everyEntry) {
      expect(pageExists(e.href), e.href).toBe(true)
    }
    for (const g of RATE_GROUPS) for (const c of g.categories) expect(pageExists(`/rates/${c.slug}`), c.slug).toBe(true)
  })
})

describe('⌘K jump-to', () => {
  it('finds every page a role may open, rate categories and settings included', () => {
    const admin = jumpEntriesFor('admin', { salesBoard: true }).map(e => e.href)
    for (const e of everyEntry.filter(e => e.roles.includes('admin'))) expect(admin, e.href).toContain(e.href)
    for (const g of RATE_GROUPS) for (const c of g.categories) expect(admin).toContain(`/rates/${c.slug}`)
    const member = jumpEntriesFor('member').map(e => e.href)
    expect(member).not.toContain('/rates/hotels')
    expect(member).not.toContain('/settings/company')
    expect(member).toContain('/settings/profile')
  })

  it('ranks a label match first and finds old names by keyword', () => {
    const all = jumpEntriesFor('admin')
    expect(rankJump(all, 'hot')[0].label).toBe('Hotels')
    expect(rankJump(all, 'demand calendar').map(e => e.label)).toContain('Seasonal premiums')
    expect(rankJump(all, 'user management').map(e => e.label)).toContain('Team & roles')
  })

  it('the sidebar is built from the config, not written by hand', () => {
    const src = readFileSync(path.join(process.cwd(), 'components/Sidebar.tsx'), 'utf8')
    expect(src).toContain('mainNavFor(role, { sales_board: salesBoard })')
    expect(src).not.toMatch(/href=["']\/(?!settings)/)
  })
})

describe('the Rates menu', () => {
  it('every category has a table to count, and nothing else', async () => {
    const { RATE_TABLES } = await import('@/lib/rates/rate-categories')
    const slugs = RATE_GROUPS.flatMap(g => g.categories.map(c => c.slug)).sort()
    expect(Object.keys(RATE_TABLES).sort()).toEqual(slugs)
  })

  it('its summary is for managers and admins, like the sheets', () => {
    const src = readFileSync(path.join(process.cwd(), 'app/api/rates/summary/route.ts'), 'utf8')
    expect(src).toContain("roleDenied(auth.role, 'manage')")
  })
})

describe('Publish lives in Settings (operator, 2026-12-09)', () => {
  it('is not in the main sidebar, and is in Settings › Company & brand for every role that had Website', async () => {
    const { MAIN_NAV, SETTINGS_NAV } = await import('@/lib/nav/config')
    const main = (MAIN_NAV as unknown as Array<{ items: Array<{ href: string; label: string }> }>).flatMap(s => s.items)
    expect(main.some(i => i.href === '/publish' || i.label === 'Website')).toBe(false)
    const company = SETTINGS_NAV.find(g => g.key === 'company')!
    const item = company.items.find(i => i.href === '/publish')!
    expect(item.label).toBe('Publish')
    expect(item.roles).toEqual(expect.arrayContaining(['admin', 'manager', 'member']))
  })
})
