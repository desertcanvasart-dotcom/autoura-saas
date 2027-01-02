'use client'

import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { currentMembershipSideBySide, type MembershipDb } from '@/lib/current-membership'
import { createClient } from '@/app/supabase'
import type { Json } from '@/types/database.types'
import { useAuth } from './AuthContext'

interface Tenant {
  id: string
  /** The sales board (Sell menu) — migration 507, switched on per company. */
  sales_board_enabled?: boolean | null
  company_name: string
  contact_email: string | null
  logo_url: string | null
  // Branding — on TENANTS, the single source of truth since migration 255.
  // These were undeclared here while existing at runtime (select('*')),
  // which is how code reading the wrong table type-checked for two days.
  primary_color: string | null
  secondary_color: string | null
  /**
   * The agency's house margin (migration 279). NULL means "not set" — the
   * resolver then falls through to the platform constant. 0 is a real value
   * (an at-cost agency), so never coerce this with `|| 25`.
   * See lib/pricing/resolve-margin.ts.
   */
  default_margin_percent: number | null
  /** Warn on an itinerary below this margin, on cost (migration 399). NULL = not set. */
  min_margin_percent?: number | null
  /**
   * The currency this agency bills in (migration 281 reconciled it with the
   * legacy `currency` column and pins the two together). Amounts belonging to
   * a tenant must be rendered in THIS, not a hard-coded symbol — tenants
   * genuinely differ, and one already bills in USD.
   */
  default_currency: string | null
  /** Pricing defaults and currencies, company-wide (migration 456). */
  default_cost_mode?: string
  default_tier?: string | null
  /** The currency new quotes are SHOWN in; null = default_currency. */
  default_quote_currency?: string | null
  /** Added to prices shown in another currency (display only). 0 = off. */
  conversion_buffer_percent?: number | null
  /** Currencies quote pickers offer; null = all supported. */
  currencies_in_use?: string[] | null
  /** C3.4: the currency all stored rates are read in; null = EUR. */
  rates_currency?: string | null
  company_phone: string | null
  company_website: string | null
  tagline: string | null
  // Letterhead footer on documents (migration 394). NULL = line omitted.
  company_address?: string | null
  license_number?: string | null
  tax_number?: string | null
  document_footer_text?: string | null
  // What travel contracts name (Settings → Organization, migration 403).
  operating_country?: string | null
  contract_governing_law?: string | null
  deposit_percent?: number | null
  /** The company's IANA timezone (Settings → Organization). Server-side
   *  "today" follows it (lib/tenant-today). NULL / 'UTC' by default. */
  timezone?: string | null
  /** The language the team's screens start in (migration 229); each person can choose their own. */
  locale?: string | null
  created_at: string | null
  updated_at: string | null
}

interface TenantMember {
  id: string
  tenant_id: string
  user_id: string
  role: 'owner' | 'admin' | 'manager' | 'member' | 'viewer'
  status: 'active' | 'invited' | 'suspended'
  invited_by: string | null
  invited_at: string | null
  joined_at: string | null
  created_at: string | null
  updated_at: string | null
}

/** The row as read: role and status are plain strings until narrowed. */
type TenantMemberRow = Omit<TenantMember, 'role' | 'status'> & { role: string; status: string }

interface TenantFeatures {
  id: string
  tenant_id: string
  /** DEPRECATED (mig 255): branding lives on Tenant. Never read these. */
  logo_url: string | null
  primary_color: string | null
  secondary_color: string | null
  custom_settings: Json | null
  created_at: string | null
  updated_at: string | null
}

interface TenantContextType {
  tenant: Tenant | null
  tenantMember: TenantMember | null
  features: TenantFeatures | null
  loading: boolean
  refetchTenant: () => Promise<void>

  // Permission checks
  isOwner: boolean
  isAdmin: boolean
  isManager: boolean
  canManageMembers: boolean
  canDeleteQuotes: boolean
  canManagePartners: boolean
}

const TenantContext = createContext<TenantContextType | undefined>(undefined)

async function companyForViewer(): Promise<{ data: Tenant; error: null } | { data: null; error: Error }> {
  const res = await fetch('/api/me/company', { cache: 'no-store' })
  const body = await res.json().catch(() => null) as { data?: Tenant; error?: string } | null
  return res.ok && body?.data ? { data: body.data, error: null } : { data: null, error: new Error(body?.error || 'Could not load the company') }
}

const supabase = createClient()

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [tenantMember, setTenantMember] = useState<TenantMember | null>(null)
  const [features, setFeatures] = useState<TenantFeatures | null>(null)
  const [loading, setLoading] = useState(true)
  // Bounded retry budget for transient initial-fetch failures; reset when
  // the user changes.
  const retryCount = useRef(0)

  // Fetch tenant data as soon as the signed-in user is known. This used to
  // wait for the auth provider to finish loading the PROFILE first, which the
  // company does not depend on: one whole trip to the server spent waiting.
  // `loading` stays true until the company is here, so nothing flashes.
  const startedForUserId = useRef<string | null>(null)
  useEffect(() => {
    if (user) {
      // authLoading turning false for the same person must not fetch again.
      if (startedForUserId.current === user.id) return
      startedForUserId.current = user.id
      retryCount.current = 0
      fetchTenantData()
      return
    }

    // If auth is still loading, keep tenant loading true to prevent flash
    if (authLoading) {
      setLoading(true)
      return
    }

    // Auth is done loading and there's no user - clear data
    startedForUserId.current = null
    setTenant(null)
    setTenantMember(null)
    setFeatures(null)
    setLoading(false)
    // user?.id, not user: the auth provider keeps the object identity stable
    // for the same person, but depending on the id makes this effect immune
    // to upstream identity churn regardless — a re-fetch here flips `loading`
    // and blinks every consumer that renders a skeleton on it (the sidebar's
    // tenant block did, on every navigation).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, authLoading])

  const fetchTenantData = async () => {
    if (!user) {
      setLoading(false)
      return
    }

    try {
      // Stale-while-revalidate: only show a loading state when there is
      // nothing to show yet. A background refresh keeps the current tenant
      // on screen instead of collapsing it into a skeleton.
      if (!tenant) setLoading(true)

      // 1. Get user's tenant membership
      // maybeSingle + limit(1), not single(): the schema allows a user to hold
      // memberships in several tenants (tenant_members is UNIQUE per
      // tenant/user PAIR), and single() errors on 2+ rows as well as on 0 —
      // so a second membership broke the context outright, and someone with
      // none at all was reported as a fetch failure and retried forever.
      // The current company is the database's answer (the chosen one, else
      // the oldest) — the same one RLS filters by. lib/current-membership.ts
      // Asked side by side with the list of the user's memberships: one wait.
      const { data: memberData, error: memberError } = await currentMembershipSideBySide<TenantMemberRow>(
        supabase as unknown as MembershipDb,
        user.id,
        '*',
      )

      if (memberError) {
        console.error('Error fetching tenant member:', memberError)
        throw memberError
      }

      // No active membership is a real state, not an error: an invitation
      // that failed halfway, or a suspended account. Retrying cannot conjure
      // one, so stop here and let the app render its empty state.
      if (!memberData) {
        setTenantMember(null)
        setTenant(null)
        setFeatures(null)
        return
      }

      // role/status are DB-constrained strings; narrow them to the app-level unions
      setTenantMember({
        ...memberData,
        role: memberData.role as TenantMember['role'],
        status: memberData.status as TenantMember['status'],
      })

      // 2 + 3. The company and its features, side by side (they were asked
      // for one after the other; neither needs the other's answer).
      // The company row holds the company's margins, so a viewer's login
      // cannot read it (migration 569): the server sends them the rest.
      const [{ data: tenantData, error: tenantError }, { data: featuresData, error: featuresError }] = await Promise.all([
        memberData.role === 'viewer'
          ? companyForViewer()
          : supabase
            .from('tenants')
            .select('*')
            .eq('id', memberData.tenant_id)
            .single(),
        supabase
          .from('tenant_features')
          .select('*')
          .eq('tenant_id', memberData.tenant_id)
          .single(),
      ])

      if (tenantError) {
        console.error('Error fetching tenant:', tenantError)
        throw tenantError
      }
      if (featuresError) {
        console.error('Error fetching tenant features:', featuresError)
        throw featuresError
      }

      setTenant(tenantData)
      setFeatures(featuresData)

    } catch (error) {
      console.error('Failed to fetch tenant data:', error)
      // A transient failure (flaky network at load) must not leave the
      // whole session with null tenant/features and no error UI. The fetch
      // effect only re-runs on a user-id change, so retry here — bounded,
      // backing off, and only while there is still nothing loaded.
      if (!tenant && retryCount.current < 3) {
        retryCount.current += 1
        setTimeout(() => fetchTenantData(), 3000 * retryCount.current)
      }
    } finally {
      setLoading(false)
    }
  }

  const refetchTenant = async () => {
    await fetchTenantData()
  }

  // Permission checks
  const isOwner = tenantMember?.role === 'owner'
  const isAdmin = tenantMember?.role === 'admin' || isOwner
  const isManager = tenantMember?.role === 'manager' || isAdmin
  const canManageMembers = isAdmin
  const canDeleteQuotes = isManager
  const canManagePartners = isManager

  const value = {
    tenant,
    tenantMember,
    features,
    loading,
    refetchTenant,

    // Permissions
    isOwner,
    isAdmin,
    isManager,
    canManageMembers,
    canDeleteQuotes,
    canManagePartners,
  }

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>
}

// No-op fallback for SSR/prerendering when TenantProvider isn't available
const noopTenantContext: TenantContextType = {
  tenant: null,
  tenantMember: null,
  features: null,
  loading: true, // Treat as loading during SSR to prevent content flash
  refetchTenant: async () => {},

  // Permissions (default to false during SSR)
  isOwner: false,
  isAdmin: false,
  isManager: false,
  canManageMembers: false,
  canDeleteQuotes: false,
  canManagePartners: false,
}

export function useTenant() {
  const context = useContext(TenantContext)

  // During SSR/prerendering, context won't be available
  // Return a no-op fallback to allow initial render to complete
  if (context === undefined) {
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
      console.warn('useTenant: TenantProvider not found, using no-op fallback')
    }
    return noopTenantContext
  }

  return context
}
