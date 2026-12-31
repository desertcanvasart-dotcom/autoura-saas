'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Search, Menu, X, User, Settings, LogOut, Shield, Check } from 'lucide-react'
import { useAuth } from '@/app/contexts/AuthContext'
import { useTenant } from '@/app/contexts/TenantContext'
import NotificationBell from '@/components/NotificationBell'
import CommandPalette from '@/components/nav/CommandPalette'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'

// Which build you are looking at — shown beside the tenant's name.
//
// There are two Autoura apps and they read identically in a screenshot: this
// one (getautoura.net, the SaaS) and the autoura.net "Autoura Ops" app. The
// tag exists to tell them apart while working on them.
//
// It is therefore OFF in production by default. The slot it sits next to is
// white-label — a paying agency should see their own brand, not a label
// describing our deployment topology. Set NEXT_PUBLIC_APP_LABEL to show it
// anywhere you do want it (a staging deploy, say); it is inlined at build
// time like any NEXT_PUBLIC_ value.
const APP_LABEL =
  process.env.NEXT_PUBLIC_APP_LABEL ||
  (process.env.NODE_ENV !== 'production' ? 'SaaS' : '')

/** One role, in the words people use: an owner is shown as Owner, a member as Staff. */
export function roleLabel(membershipRole: string | null | undefined): string {
  switch (membershipRole) {
    case 'owner': return msg('Owner')
    case 'admin': return msg('Admin')
    case 'manager': return msg('Manager')
    case 'member': return msg('Staff')
    case 'viewer': return msg('Viewer')
    default: return msg('Staff')
  }
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?'
}

interface TopBarProps {
  /** The Settings area has its own menu, so no button for the main one. */
  variant?: 'app' | 'settings'
  sidebarOpen?: boolean
  onToggleSidebar?: () => void
}

export default function TopBar({ variant = 'app', sidebarOpen, onToggleSidebar }: TopBarProps) {
  const { t } = useI18n()
  const { tenant } = useTenant()
  const [paletteOpen, setPaletteOpen] = useState(false)

  // The company's uploaded logo when it has one; the Autoura icon otherwise,
  // and also if that logo fails to load, so the slot never shows a broken image.
  const tenantLogo = tenant?.logo_url || null
  const [failedLogo, setFailedLogo] = useState<string | null>(null)
  const brandSrc = tenantLogo && tenantLogo !== failedLogo ? tenantLogo : '/get-autoura-icon.png'

  // ⌘K / Ctrl+K anywhere, the Settings area included.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen(o => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Read after mount: the server has no navigator, and guessing would make
  // the first client render disagree with the HTML.
  const [isMac, setIsMac] = useState(false)
  useEffect(() => { setIsMac(/Mac|iPhone|iPad/.test(navigator.platform)) }, [])

  return (
    <header className="h-14 shrink-0 bg-white border-b border-gray-200 flex items-center gap-3 px-3 sm:px-4 z-50 relative">
      {variant === 'app' && (
        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-2 -ml-1 rounded-md text-gray-600 hover:bg-gray-100"
          aria-label={sidebarOpen ? t('Close menu') : t('Open menu')}
          aria-expanded={!!sidebarOpen}
          aria-controls="main-sidebar"
        >
          {sidebarOpen ? <X size={20} strokeWidth={1.7} /> : <Menu size={20} strokeWidth={1.7} />}
        </button>
      )}

      <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0 sm:shrink-0 lg:w-[232px]">
        {/* The tenant's own logo beside their name: this slot is theirs. */}
        <img
          src={brandSrc}
          alt=""
          className="h-7 w-auto max-w-[7rem] object-contain shrink-0"
          onError={() => { if (brandSrc === tenantLogo) setFailedLogo(tenantLogo) }}
        />
        <span className="flex items-center gap-1.5 min-w-0">
          {tenant && <span className="text-[15px] font-semibold text-gray-900 truncate">{tenant.company_name}</span>}
          {APP_LABEL && (
            <span className="hidden sm:inline text-xs font-semibold uppercase tracking-wide text-gray-400 shrink-0">{APP_LABEL}</span>
          )}
        </span>
      </Link>

      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        className="hidden sm:flex items-center gap-2 flex-1 min-w-0 max-w-xl h-9 px-3 rounded-lg border border-gray-200 bg-gray-50 text-sm text-gray-500 hover:border-gray-300"
        aria-label={t('Search or jump to')}
      >
        <Search size={16} strokeWidth={1.7} aria-hidden />
        <span className="truncate">{t('Search or jump to… bookings, clients, rate pages, settings')}</span>
        <kbd className="ml-auto text-xs border border-gray-200 rounded px-1.5 py-0.5 bg-white">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>

      <div className="ml-auto flex items-center gap-1 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="sm:hidden p-2 rounded-md text-gray-600 hover:bg-gray-100"
          aria-label={t('Search or jump to')}
        >
          <Search size={18} strokeWidth={1.7} />
        </button>
        <NotificationBell />
        <AccountMenu />
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </header>
  )
}

function AccountMenu() {
  const router = useRouter()
  const { t } = useI18n()
  const { profile, user, signOut, isSuperAdmin } = useAuth()
  const { tenant, tenantMember } = useTenant()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // The companies this login works in; the switch appears only with two or
  // more. The choice is saved server-side (POST /api/me/companies), so RLS,
  // every API route and every page follow it from the next request.
  const [companies, setCompanies] = useState<Array<{ tenant_id: string; company_name: string; role: string }>>([])
  const [switching, setSwitching] = useState(false)
  const [switchError, setSwitchError] = useState<string | null>(null)
  const memberTenantId = tenantMember?.tenant_id
  useEffect(() => {
    if (!memberTenantId) return
    let alive = true
    fetch('/api/me/companies')
      .then(r => r.json())
      .then(j => { if (alive && j?.success) setCompanies(j.data.companies ?? []) })
      .catch(() => {})
    return () => { alive = false }
  }, [memberTenantId])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  const switchTo = async (tenantId: string) => {
    if (!tenantId || tenantId === tenant?.id) return
    setSwitching(true)
    setSwitchError(null)
    try {
      const res = await fetch('/api/me/companies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenant_id: tenantId }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok || !j.success) throw new Error(j.error || t('Could not switch company'))
      // A full load: every context, cache and open page starts again in the
      // new company — nothing from the old one stays on screen.
      window.location.href = '/dashboard'
    } catch (e) {
      setSwitchError(e instanceof Error ? e.message : t('Could not switch company'))
      setSwitching(false)
    }
  }

  const name = profile?.full_name || user?.email || t('You')
  // Nothing until the membership has loaded — never a guessed role.
  const role = tenantMember ? t(roleLabel(tenantMember.role)) : ''
  const go = (href: string) => { setOpen(false); router.push(href) }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2.5 pl-1 pr-1 sm:pr-2 py-1 rounded-lg hover:bg-gray-100"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('Account menu')}
      >
        <span className="w-8 h-8 rounded-full bg-primary-100 text-primary-800 text-xs font-semibold flex items-center justify-center shrink-0">
          {initials(name)}
        </span>
        <span className="hidden md:flex flex-col items-start leading-tight text-left">
          <span className="text-[13px] font-medium text-gray-900 max-w-[160px] truncate">{name}</span>
          <span className="text-xs text-gray-500">{role}</span>
        </span>
      </button>

      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-64 bg-white border border-gray-200 rounded-xl shadow-lg py-2 z-[60]">
          <div className="px-4 pb-2 border-b border-gray-100">
            <p className="text-sm font-medium text-gray-900 truncate">{name}</p>
            <p className="text-xs text-gray-500 flex items-center gap-1.5">
              {role}{tenant ? ` · ${tenant.company_name}` : ''}
            </p>
            {isSuperAdmin && (
              <span className="mt-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 text-xs font-semibold uppercase tracking-wide">
                <Shield size={11} strokeWidth={1.7} /> {t('Platform staff')}
              </span>
            )}
          </div>

          {companies.length > 1 && (
            <div className="py-1 border-b border-gray-100">
              <p className="px-4 pt-1 pb-0.5 text-xs font-semibold uppercase tracking-wider text-gray-400">{t('Switch company')}</p>
              {companies.map(c => (
                <button
                  key={c.tenant_id}
                  type="button"
                  role="menuitem"
                  disabled={switching}
                  onClick={() => void switchTo(c.tenant_id)}
                  className="w-full flex items-center gap-2 px-4 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  <span className="truncate">{c.company_name}</span>
                  <span className="text-xs text-gray-400">{t(roleLabel(c.role))}</span>
                  {c.tenant_id === tenant?.id && <Check size={14} strokeWidth={1.7} className="ml-auto text-primary-700" />}
                </button>
              ))}
              {switchError && <p className="px-4 pt-1 text-xs text-red-600">{switchError}</p>}
            </div>
          )}

          <div className="py-1">
            <MenuItem icon={User} label={t('Profile')} onClick={() => go('/settings/profile')} />
            <MenuItem icon={Settings} label={t('Settings')} onClick={() => go('/settings/profile')} />
            {isSuperAdmin && <MenuItem icon={Shield} label={t('Platform admin')} onClick={() => go('/super-admin')} />}
          </div>
          <div className="pt-1 border-t border-gray-100">
            <MenuItem
              icon={LogOut}
              label={t('Sign out')}
              onClick={async () => {
                setOpen(false)
                try { await signOut() } catch (error) { console.error('Sign out error:', error) }
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

function MenuItem({ icon: Icon, label, onClick }: { icon: typeof User; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
    >
      <Icon size={16} strokeWidth={1.7} className="text-gray-500" aria-hidden />
      {label}
    </button>
  )
}
