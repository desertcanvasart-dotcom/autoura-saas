'use client'
import { useTenant } from '@/app/contexts/TenantContext'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import {
  Plane, Wallet, Inbox, Eye, FileText, Users, AlertCircle, Activity,
  ArrowRight, Layers, Sparkles,
} from 'lucide-react'
import { createClient } from '@/app/supabase'
import { useRole } from '@/hooks/useRole'
import { getCurrencySymbol } from '@/lib/currency'
import { formatScreenMoney } from '@/lib/i18n/format'
import { msg, type Words } from '@/lib/i18n/core'
import TodayOnTheGround from '@/app/components/TodayOnTheGround'
import NeedsAttention from './NeedsAttention'
import ExpiringContracts from './ExpiringContracts'
import { useI18n } from '@/components/i18n/LanguageProvider'

// ============================================
// THE OPERATOR'S DAY
// ============================================
// This dashboard answers the questions an operator actually opens the app
// with — what departs soon, who owes me money, what needs a reply, who has
// read my proposal, which quotes are going cold — rather than "how big is my
// database?".
//
// It replaced a version whose "Upcoming Trips" card was literally
// `upcomingTrips: 0, // Legacy field`: hardcoded, querying nothing, and so
// reading 0 forever even with trips departing tomorrow. `recentActivity` was
// hardcoded 0 too, which is why "Recent Activity" was permanently empty.
//
// Every figure now comes from /api/dashboard, which reports per-card query
// failures. A number we could not fetch is HIDDEN, never rendered as 0 —
// because an operator acts on these.

interface DashboardData {
  windowDays: number
  /** The company's today (its timezone), YYYY-MM-DD. */
  today: string
  departures: {
    count: number
    items: { id: string; reference: string; tripName: string; startDate: string; status: string; balanceDue: number; currency: string }[]
  }
  /** Null for a viewer: what clients owe is for staff. */
  outstanding: {
    count: number
    overdueCount: number
    /** One total per currency — amounts in different currencies never add. */
    totals: Record<string, number>
    overdueTotals: Record<string, number>
    items: { id: string; reference: string; clientName: string; balanceDue: number; currency: string; dueDate: string | null }[]
  } | null
  inbox: {
    count: number
    items: { id: string; threadId: string | null; sender: string; snippet: string; channel: string; receivedAt: string }[]
  }
  proposals: {
    count: number
    items: { id: string; itineraryId: string; tripName: string; clientName: string | null; viewCount: number; lastViewedAt: string | null }[]
  }
  quotes: { staleCount: number; expiredCount: number; awaitingCount: number }
  clients: { total: number | null }
  degraded: { card: string; reason: string }[]
}

const supabase = createClient()
const CHANNELS: Record<string, string> = { email: msg('email') }

/** The cards /api/dashboard can fail to fill. */
const CARD_NAMES: Record<string, string> = {
  departures: msg('departures'), outstanding: msg('outstanding'), inbox: msg('inbox'),
  proposals: msg('proposals'), quotes: msg('quotes'), clients: msg('clients'),
}

export default function DashboardPage() {
  const { t, tn, language, locale } = useI18n()
  const { tenant } = useTenant()
  const { role } = useRole()
  // Links only where the role can go: a viewer clicking "Outstanding" was
  // bounced back here by the middleware, so the card looked dead.
  const staff = role !== 'viewer'
  const manage = role === 'admin' || role === 'manager'
  const [data, setData] = useState<DashboardData | null>(null)
  const [userName, setUserName] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setError('')
      const [profile, dashRes] = await Promise.all([
        (async () => {
          const { data: { user } } = await supabase.auth.getUser()
          if (!user) return null
          const { data } = await supabase
            .from('user_profiles')
            .select('full_name')
            .eq('id', user.id)
            .maybeSingle()
          return data
        })(),
        fetch('/api/dashboard').then((r) => r.json()),
      ])

      if (profile) {
        const full = profile.full_name || ''
        setUserName(full.split(' ')[0] || '')
      }
      if (!dashRes?.success) throw new Error(dashRes?.error || msg('Could not load your dashboard'))
      setData(dashRes as DashboardData)
    } catch (e) {
      console.error('Dashboard load failed:', e)
      setError(e instanceof Error ? e.message : msg('We couldn’t load your dashboard data.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) {
    return (
      <div className="p-4 lg:p-6 space-y-6">
        <div className="h-8 w-64 bg-gray-100 rounded animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[120px] bg-gray-100 rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[0, 1].map((i) => <div key={i} className="h-56 bg-gray-100 rounded-lg animate-pulse" />)}
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="p-4 lg:p-6">
        <div className="max-w-md mx-auto mt-12 bg-white rounded-lg shadow-sm border border-danger/30 p-6 text-center">
          <AlertCircle className="w-10 h-10 text-danger mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-gray-900 mb-1">{t('Couldn’t load your dashboard')}</h2>
          <p className="text-sm text-gray-600 mb-4">{t(error)}</p>
          <button
            onClick={() => { setLoading(true); load() }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 transition-colors"
          >
            <Activity className="w-4 h-4" />
            {t('Retry')}
          </button>
        </div>
      </div>
    )
  }

  const { departures, outstanding, inbox, proposals, quotes, clients, degraded } = data
  const failed = (card: string) => degraded.some((d) => d.card === card)
  const money = (n: number, currency: string) =>
    language !== 'en' ? formatScreenMoney(n, currency, language) : `${getCurrencySymbol(currency)}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const moneyTotals = (totals: Record<string, number>) => {
    const parts = Object.entries(totals).filter(([, v]) => v > 0).map(([c, v]) => money(v, c))
    // Nothing owed yet: show 0 in the company's own currency (it read €0.00
    // to every new non-EUR company).
    return parts.length ? parts.join(' + ') : money(0, Object.keys(totals)[0] || tenant?.default_currency || 'EUR')
  }
  const fmtDate = (d: string | null) => shortDate(d, locale)
  const daysAway = (d: string | null) => daysFromToday(d, data.today)

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">
          {userName ? t('Welcome Back, {name}!', { name: userName }) : t('Welcome Back!')}
        </h1>
        <p className="text-sm text-gray-600 mt-1">{t('Here’s what needs you today.')}</p>
      </div>

      {degraded.length > 0 && (
        <div className="flex items-start gap-2 bg-warning/10 border border-warning/30 rounded-lg p-3">
          <AlertCircle className="w-4 h-4 text-warning mt-0.5 shrink-0" />
          <p className="text-xs text-gray-700">
            {t('Some figures couldn’t be loaded ({cards}), so they’re shown as “—” rather than zero. Refresh to try again.', { cards: degraded.map((d) => t(CARD_NAMES[d.card] ?? d.card)).join(', ') })}
          </p>
        </div>
      )}

      {/* The four questions an operator opens the app with */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title={t('Departing in {count} days', { count: data.windowDays })}
          value={failed('departures') ? '—' : departures.count}
          icon={Plane}
          href={staff ? '/bookings' : null}
          color="primary"
          subtitle={
            failed('departures') ? t('Unavailable')
              : departures.items[0] ? t('Next: {day}', { day: fmtDate(departures.items[0].startDate) })
              : t('Nothing scheduled')
          }
        />
        {outstanding && (
          <StatCard
            title={t('Outstanding')}
            value={failed('outstanding') ? '—' : moneyTotals(outstanding.totals)}
            icon={Wallet}
            href="/invoices"
            color={outstanding.overdueCount > 0 ? 'orange' : 'primary'}
            subtitle={
              failed('outstanding') ? t('Unavailable')
                : outstanding.overdueCount > 0
                  ? tn(outstanding.overdueCount, { one: '{count} overdue · {amount}', other: '{count} overdue · {amount}' }, { amount: moneyTotals(outstanding.overdueTotals) })
                  : outstanding.count > 0
                    ? tn(outstanding.count, { one: '{count} open invoice', other: '{count} open invoices' })
                    : t('All settled')
            }
          />
        )}
        <StatCard
          title={t('Needs a reply')}
          value={failed('inbox') ? '—' : inbox.count}
          icon={Inbox}
          href={staff ? '/inbox' : null}
          color="purple"
          subtitle={failed('inbox') ? t('Unavailable') : inbox.count === 0 ? t('Inbox clear') : t('Unanswered messages')}
        />
        <StatCard
          title={t('Quotes awaiting client')}
          value={failed('quotes') ? '—' : quotes.awaitingCount}
          icon={FileText}
          href={staff ? '/quotes?tab=b2c' : null}
          color="warning"
          subtitle={
            failed('quotes') ? t('Unavailable')
              : quotes.staleCount > 0 ? t('{count} with no reply in 5+ days', { count: quotes.staleCount })
              : quotes.expiredCount > 0 ? tn(quotes.expiredCount, { one: '{count} expired', other: '{count} expired' })
              : t('Nothing waiting')
          }
        />
      </div>

      {/* The page says "here's what needs you today" — this is the answer
          (C4). Loads independently so a slow scan never holds up the rest. */}
      <NeedsAttention />

      {/* Supplier agreements running out — the renewal reminder for the
          contracts kept under Suppliers → Documents. */}
      <ExpiringContracts />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* The execution layer's cross-trip view: every trip running today
            with its latest checkpoint (staff tap-links / trip_events). */}
        <TodayOnTheGround />
        <Panel
          title={t('Departing soon')}
          icon={Plane}
          href={staff ? '/bookings' : null}
          empty={departures.items.length === 0}
          emptyIcon={Plane}
          emptyTitle={t('No trips in the next {count} days', { count: data.windowDays })}
          emptyHint={t('Confirmed bookings appear here as their departure approaches.')}
        >
          {departures.items.map((d) => {
            const days = daysAway(d.startDate)
            return (
              <Row key={d.id} href={staff ? `/bookings/${d.id}` : null}>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{d.tripName}</p>
                  <p className="text-xs text-gray-500">
                    {fmtDate(d.startDate)}
                    {days !== null && ` · ${days === 0 ? t('today') : days === 1 ? t('tomorrow') : tn(days, { one: 'in {count} day', other: 'in {count} days' })}`}
                  </p>
                </div>
                {d.balanceDue > 0 && (
                  <span className="text-xs font-medium text-amber-700 bg-amber-50 px-2 py-1 rounded shrink-0 ml-3">
                    {t('{amount} due', { amount: money(d.balanceDue, d.currency) })}
                  </span>
                )}
              </Row>
            )
          })}
        </Panel>

        {/* The signal nothing else in the app surfaces: itinerary_shares
            records view_count and last_viewed_at, and until now nothing read
            them. Knowing a client opened their proposal three times tells a
            salesperson exactly who to call. */}
        <Panel
          title={t('Clients reading their proposal')}
          icon={Eye}
          href={staff ? '/itineraries' : null}
          empty={proposals.items.length === 0}
          emptyIcon={Eye}
          emptyTitle={t('No proposals opened yet')}
          emptyHint={t('Share an itinerary link and you’ll see here when the client opens it.')}
        >
          {proposals.items.map((p) => (
            <Row key={p.id} href={staff ? `/itineraries/${p.itineraryId}` : null}>
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{p.tripName}</p>
                <p className="text-xs text-gray-500 truncate">
                  {p.clientName ? `${p.clientName} · ` : ''}
                  {t('opened {count}×', { count: p.viewCount })}{p.lastViewedAt ? ` · ${timeAgo(p.lastViewedAt, t)}` : ''}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-gray-300 shrink-0 ml-3" />
            </Row>
          ))}
        </Panel>

        {outstanding && (
        <Panel
          title={t('Largest balances owed')}
          icon={Wallet}
          href="/invoices"
          empty={outstanding.items.length === 0}
          emptyIcon={Wallet}
          emptyTitle={t('Nothing outstanding')}
          emptyHint={t('You’re all paid up — unpaid invoices will appear here.')}
        >
          {outstanding.items.map((i) => {
            const d = i.dueDate ? daysAway(i.dueDate) : null
            const overdue = d !== null && d < 0
            return (
              <Link key={i.id} href={`/invoices/${i.id}`} className="flex items-center justify-between py-2.5 px-1 hover:bg-gray-50 rounded transition-colors">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{i.clientName || i.reference}</p>
                  <p className="text-xs text-gray-500">{i.dueDate ? t('Due {day}', { day: fmtDate(i.dueDate) }) : t('No due date')}</p>
                </div>
                <span className={`text-xs font-medium px-2 py-1 rounded shrink-0 ml-3 ${overdue ? 'text-red-700 bg-red-50' : 'text-gray-700 bg-gray-100'}`}>
                  {money(i.balanceDue, i.currency)}
                </span>
              </Link>
            )
          })}
        </Panel>
        )}

        {/* Who wrote and what: staff only. A viewer has the number, above. */}
        {staff && <Panel
          title={t('Waiting on your reply')}
          icon={Inbox}
          href={staff ? '/inbox' : null}
          empty={inbox.items.length === 0}
          emptyIcon={Inbox}
          emptyTitle={t('Inbox clear')}
          emptyHint={t('New client messages land here across email and WhatsApp.')}
        >
          {inbox.items.map((m) => (
            <Row key={m.id} href={staff ? '/inbox' : null} align="start">
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{m.sender || t('Unknown sender')}</p>
                <p className="text-xs text-gray-500 truncate">{m.snippet}</p>
              </div>
              <span className="text-xs uppercase tracking-wide text-gray-400 shrink-0 ml-3 mt-0.5">
                {t(CHANNELS[m.channel] ?? m.channel)}
              </span>
            </Row>
          ))}
        </Panel>}
      </div>

      {/* Only the shortcuts this role can open (a viewer has none). */}
      {staff && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <h2 className="text-sm font-semibold text-gray-900 mb-3">{t('Quick Actions')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <QuickAction href="/itineraries/new" icon={Sparkles} title={t('New Quote')} hint={t('Create an itinerary')} />
            {manage && <QuickAction href="/rates" icon={Layers} title={t('Rates Hub')} hint={t('Hotels, guides & services')} />}
            {manage && <QuickAction href="/tours/manage" icon={FileText} title={t('B2B Packages')} hint={t('Ready-made tours')} />}
            <QuickAction href="/clients" icon={Users} title={t('Clients')} hint={clients.total === null ? '—' : t('{count} total', { count: clients.total })} />
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================
// Presentation helpers
// ============================================

/** A DATE column as written: read and shown in UTC, so it never moves a day
 *  in a browser west of Greenwich. */
function shortDate(d: string | null, locale: string): string {
  if (!d) return '—'
  const t = new Date(String(d).slice(0, 10) + 'T00:00:00Z').getTime()
  if (!Number.isFinite(t)) return '—'
  return new Date(t).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** Mirrors lib/dashboard-metrics.daysUntil, counted from the company's today
 *  (the server's answer), not the browser's UTC date. */
function daysFromToday(d: string | null, companyToday: string): number | null {
  if (!d) return null
  const t = new Date(d).getTime()
  if (!Number.isFinite(t)) return null
  const today = new Date(Date.parse(`${companyToday}T00:00:00Z`) || Date.now()); today.setUTCHours(0, 0, 0, 0)
  const target = new Date(t); target.setUTCHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}

function timeAgo(iso: string, t: Words['t']): string {
  const then = new Date(iso).getTime()
  if (!Number.isFinite(then)) return ''
  const mins = Math.floor((Date.now() - then) / 60_000)
  if (mins < 1) return t('just now')
  if (mins < 60) return t('{n}m ago', { n: mins })
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return t('{n}h ago', { n: hrs })
  return t('{n}d ago', { n: Math.floor(hrs / 24) })
}

function StatCard({
  title, value, icon: Icon, href, color = 'primary', subtitle,
}: {
  title: string
  value: string | number
  icon: React.ComponentType<{ className?: string }>
  /** Null when the role cannot open the page: the card is not a link. */
  href: string | null
  color?: 'primary' | 'warning' | 'purple' | 'orange'
  subtitle?: string
}) {
  const dotColors = {
    primary: 'bg-primary-600',
    warning: 'bg-warning',
    purple: 'bg-primary-600',
    orange: 'bg-amber-600',
  }
  const card = (
      <div className={`bg-white rounded-lg shadow-sm border border-gray-200 p-4 ${href ? 'hover:shadow-md' : ''} transition-shadow h-full min-h-[120px] flex flex-col`}>
        <div className="flex items-start justify-between flex-1">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <p className="text-xs text-gray-600">{title}</p>
              <div className={`w-1.5 h-1.5 rounded-full ${dotColors[color]}`} />
            </div>
            <p className="text-2xl font-bold text-gray-900 truncate">{value}</p>
            {subtitle && <p className="text-xs text-gray-600 mt-1 truncate">{subtitle}</p>}
          </div>
          <Icon className="w-5 h-5 text-gray-300 group-hover:text-gray-400 transition-colors shrink-0 ml-2" />
        </div>
      </div>
  )
  return href ? <Link href={href} className="block group">{card}</Link> : <div className="group">{card}</div>
}

/** One panel line: a link when the role can open it, plain text when not. */
function Row({ href, align = 'center', children }: { href: string | null; align?: 'center' | 'start'; children: React.ReactNode }) {
  const cls = `flex ${align === 'start' ? 'items-start' : 'items-center'} justify-between py-2.5 px-1 rounded`
  return href
    ? <Link href={href} className={`${cls} hover:bg-gray-50 transition-colors`}>{children}</Link>
    : <div className={cls}>{children}</div>
}

function Panel({
  title, icon: Icon, href, children, empty, emptyIcon: EmptyIcon, emptyTitle, emptyHint,
}: {
  title: string
  icon: React.ComponentType<{ className?: string }>
  href: string | null
  children: React.ReactNode
  empty: boolean
  emptyIcon: React.ComponentType<{ className?: string }>
  emptyTitle: string
  emptyHint: string
}) {
  const { t } = useI18n()
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-gray-400" />
          <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
        </div>
        {href && (
          <Link href={href} className="text-xs text-primary-600 hover:text-primary-700 flex items-center gap-1">
            {t('View all')} <ArrowRight className="w-3 h-3" />
          </Link>
        )}
      </div>

      {/* An empty state names what to do next. A tenant with no data yet should
          learn the next step, not read a wall of zeros that looks broken. */}
      {empty ? (
        <div className="text-center py-8">
          <EmptyIcon className="w-8 h-8 text-gray-200 mx-auto mb-2" />
          <p className="text-sm text-gray-600">{emptyTitle}</p>
          <p className="text-xs text-gray-400 mt-1">{emptyHint}</p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100">{children}</div>
      )}
    </div>
  )
}

function QuickAction({
  href, icon: Icon, title, hint,
}: {
  href: string
  icon: React.ComponentType<{ className?: string }>
  title: string
  hint: string
}) {
  return (
    <Link href={href} className="border border-gray-200 rounded-lg p-3 hover:border-primary-300 hover:bg-gray-50 transition-colors group">
      <Icon className="w-4 h-4 text-gray-400 group-hover:text-primary-600 transition-colors mb-2" />
      <p className="text-sm font-medium text-gray-900">{title}</p>
      <p className="text-xs text-gray-500">{hint}</p>
    </Link>
  )
}
