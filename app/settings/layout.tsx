'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ChevronDown, ChevronLeft, Lock } from 'lucide-react'
import { useRole } from '@/hooks/useRole'
import { useTeamBadges } from '@/lib/use-inbox-unread'
import NavCount from '@/components/nav/NavCount'
import { settingsNavFor, settingsEntryFor, activeHref, LAST_APP_PATH_KEY } from '@/lib/nav/config'

// The Settings area: "← Back to app", then the grouped settings sidebar from
// lib/nav/config.ts. Each page gets its breadcrumb, H1, one-line description
// and "Admins only" badge here, from the same entry — so the name in the
// sidebar, the breadcrumb and the title can never drift apart.
/** Settings groups folded in this browser (by group key). */
const SETTINGS_COLLAPSED_KEY = 'autoura:settings-nav-collapsed'

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { role, canAccess } = useRole()
  const groups = useMemo(() => settingsNavFor(role), [role])
  const current = activeHref(groups.flatMap(g => g.items), pathname)
  const entry = settingsEntryFor(pathname)
  // AI agents' proposals waiting for a person, counted on Approvals. The main
  // sidebar, which counts them elsewhere in the app, is not mounted here.
  const waiting = useTeamBadges(canAccess(['admin', 'manager', 'member'])).approvals || null

  // Groups fold like the main menu's sections: a click on the title, kept
  // per browser; the group holding the open page always stays open.
  const currentGroup = groups.find(g => g.items.some(i => i.href === current))?.key
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [collapsedLoaded, setCollapsedLoaded] = useState(false)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_COLLAPSED_KEY) || '[]')
      if (Array.isArray(saved)) setCollapsed(saved.filter((k): k is string => typeof k === 'string'))
    } catch { /* storage blocked */ }
    setCollapsedLoaded(true)
  }, [])
  useEffect(() => {
    if (!collapsedLoaded) return
    try { localStorage.setItem(SETTINGS_COLLAPSED_KEY, JSON.stringify(collapsed)) } catch { /* storage blocked */ }
  }, [collapsed, collapsedLoaded])
  const toggle = (key: string) =>
    setCollapsed(c => (c.includes(key) ? c.filter(k => k !== key) : [...c, key]))

  const [backHref, setBackHref] = useState('/dashboard')
  useEffect(() => {
    try {
      const last = sessionStorage.getItem(LAST_APP_PATH_KEY)
      if (last && last.startsWith('/') && !last.startsWith('/settings')) setBackHref(last)
    } catch { /* storage blocked */ }
  }, [])

  return (
    <div className="flex flex-col md:flex-row min-h-full">
      {/* Phones: the page first, under one picker — the full menu stacked
          above it pushed every page a screen down, so a click on a setting
          seemed to do nothing (operator, 2026-10-31). */}
      <div className="md:hidden bg-white border-b border-gray-200 px-4 py-3 space-y-2">
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900">
          <ChevronLeft size={16} strokeWidth={1.7} aria-hidden /> Back to app
        </Link>
        <label className="sr-only" htmlFor="settings-page">Settings page</label>
        <select
          id="settings-page"
          value={current ?? ''}
          onChange={e => router.push(e.target.value)}
          className="w-full h-10 px-3 rounded-lg border border-gray-200 bg-white text-sm"
        >
          {!current && <option value="">Settings</option>}
          {groups.map(group => (
            <optgroup key={group.key} label={group.title}>
              {group.items.map(item => (
                <option key={item.href} value={item.href}>
                  {item.badge === 'approvals' && waiting !== null ? `${item.label} (${waiting})` : item.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <nav
        aria-label="Settings"
        className="hidden md:block md:w-60 lg:w-64 shrink-0 bg-white border-r border-gray-200 md:sticky md:top-0 md:h-[calc(100vh_-_var(--app-chrome))] overflow-y-auto px-3 py-4 [scrollbar-width:thin] [scrollbar-color:#d1d5db_transparent]"
      >
        <Link href={backHref} className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900">
          <ChevronLeft size={16} strokeWidth={1.7} aria-hidden /> Back to app
        </Link>
        <p className="px-3 pt-3 pb-2 text-lg font-semibold text-gray-900">Settings</p>
        <div className="space-y-3">
          {groups.map(group => {
            const isOpen = group.key === currentGroup || !collapsed.includes(group.key)
            return (
            <div key={group.key}>
              <button
                type="button"
                onClick={() => toggle(group.key)}
                aria-expanded={isOpen}
                className="flex items-center w-full px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-gray-500 hover:text-gray-700"
              >
                {group.title}
                {!isOpen && waiting !== null && group.items.some(i => i.badge === 'approvals') && (
                  <span className="ml-2 w-2 h-2 rounded-full bg-primary-700" title="Something new inside" />
                )}
                <ChevronDown
                  size={14}
                  strokeWidth={1.7}
                  className={`ml-auto transition-transform ${isOpen ? '' : '-rotate-90'}`}
                  aria-hidden
                />
              </button>
              {isOpen && (
              <div className="space-y-0.5">
                {group.items.map(item => {
                  const isActive = item.href === current
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[14px] ${
                        isActive ? 'bg-primary-100/70 text-primary-800 font-medium' : 'text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      {item.label}
                      {item.badge === 'approvals' && waiting !== null && <NavCount n={waiting} label="waiting for approval" />}
                    </Link>
                  )
                })}
              </div>
              )}
            </div>
            )
          })}
        </div>
      </nav>

      <div className="flex-1 min-w-0">
        {entry && (
          <div className="max-w-5xl px-4 sm:px-6 lg:px-8 pt-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm text-gray-500">Settings › {entry.group.title}</p>
                <h1 className="text-2xl font-semibold mt-1 text-gray-900">{entry.item.label}</h1>
                <p className="mt-1 text-sm text-gray-600">{entry.item.description}</p>
              </div>
              {entry.item.adminOnly && (
                <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 text-xs font-medium">
                  <Lock size={12} strokeWidth={1.7} aria-hidden /> Admins only
                </span>
              )}
            </div>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
