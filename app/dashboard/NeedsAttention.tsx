'use client'

// ============================================
// Needs attention (C4)
// ============================================
// The dashboard promises "here's what needs you today" and, until now,
// answered with totals. This is the answer: the exceptions an operator must
// act on before a group flies, each linking to the screen that fixes it.
//
// Loads on its own so a slow or failing scan degrades to a quiet panel rather
// than holding up the numbers above it.
//
// Each row can be dismissed ("seen it, handled elsewhere") — migration 397.
// A dismissal holds only while the row's state does, so it comes back when
// something changes; see withoutDismissed in lib/dashboard/attention.ts.

import { useCallback, useEffect, useState, type ComponentType } from 'react'
import Link from 'next/link'
import { AlertTriangle, CheckCircle2, Wallet, IdCard, UserRound, Users, HeartPulse, Plane, BedDouble, Car, Clock, CircleSlash, CalendarX, MessageSquare, PackagePlus, MailWarning, Star, UserPlus, X, Banknote, HandCoins } from 'lucide-react'
// The item and its kinds are the API's own. This panel used to keep a copy of
// the list, typed out by hand — and the copy stopped at four while the API
// went on to six ('extra_request' in #300, 'awaiting_reply' in #449). An item
// of a kind with no icon here rendered `undefined` as a component, which is
// React error #130, and took the WHOLE DASHBOARD down with it: reported from
// production on 2026-09-20, the first account with a customer waiting more
// than a day for a reply.
import type { AttentionItem, AttentionType } from '@/lib/dashboard/attention'
import { attentionKey, attentionFingerprint } from '@/lib/dashboard/attention'
import { checkText, isTripCheckType } from '@/lib/trip-check/text'
import { ENGLISH, msg, type TripWords } from '@/lib/i18n/core'
import { useI18n } from '@/components/i18n/LanguageProvider'

type IconType = ComponentType<{ className?: string }>

// Record<AttentionType, …>, not `as const`: a kind added to the API without an
// icon is now a type error, not a crashed page.
const ICONS: Record<AttentionType, IconType> = {
  balance_due: Wallet,
  details_missing: IdCard,
  travellers_missing: Users,
  passport_expiring: IdCard,
  traveller_needs: HeartPulse,
  flights_missing: Plane,
  no_guide: UserRound,
  guide_not_asked: UserRound,
  guide_not_confirmed: UserRound,
  stay_not_asked: BedDouble,
  stay_not_confirmed: BedDouble,
  car_not_asked: Car,
  car_not_confirmed: Car,
  supplier_declined: CircleSlash,
  service_details_missing: Clock,
  double_booked: CalendarX,
  change_request: MessageSquare,
  extra_request: PackagePlus,
  chat_extra: PackagePlus,
  awaiting_reply: MailWarning,
  review_request: Star,
  trip_cash: Banknote,
  trip_cash_waiting: Banknote,
  supplier_payment: HandCoins,
}

/** The icon for an item. The fallback is for the one case the types cannot
 *  cover: a browser tab still running yesterday's code against today's API.
 *  A list of reminders must never be able to take the page down. */
export function iconFor(type: string): IconType {
  return (ICONS as Record<string, IconType | undefined>)[type] ?? AlertTriangle
}

/** The reader's words, with dates and amounts written their way. English keeps
 *  the look it always had. */
function useWords(): TripWords {
  const { t, tn, date, money, language } = useI18n()
  return language === 'en' ? { t, tn } : { t, tn, day: date, money }
}

function waitedFor(hours: unknown, { t, tn }: TripWords): string {
  const h = Number(hours)
  if (!Number.isFinite(h) || h < 24) return t('more than a day')
  const days = Math.floor(h / 24)
  return tn(days, { one: '{count} day', other: '{count} days' })
}

/** What the first line says. A conversation is not a booking. */
export function headline(item: AttentionItem, { t }: TripWords = ENGLISH): string {
  if (item.type === 'awaiting_reply') return item.clientName || t('A customer')
  return item.tripName || item.bookingNumber || t('Booking')
}

export function describe(item: AttentionItem, words: TripWords = ENGLISH): string {
  const { t, tn } = words
  const d = item.detail
  const day = (iso: unknown) => words.day ? words.day(String(iso)) : String(iso)
  const sum = (value: number, decimals: boolean) => words.money
    ? words.money(value, String(d.currency))
    : `${d.currency} ${(decimals ? value : Math.round(value)).toLocaleString('en-GB')}`
  const others = Number(d.count) > 1 ? ` ${t('(and {count} more)', { count: Number(d.count) - 1 })}` : ''
  if (isTripCheckType(item.type)) return checkText(item.type, d, words, words.day)
  switch (item.type) {
    case 'change_request':
      return d.requestedCount
        ? tn(Number(d.requestedCount), { one: 'Asked to add {count} traveller', other: 'Asked to add {count} travellers' })
        : t('Change request waiting')
    case 'extra_request':
      return d.title ? t('Extra requested: {title}', { title: String(d.title) }) : t('An extra was requested and is waiting on the office')
    case 'chat_extra':
      return d.agreed ? t('Said yes in a message, not on the booking: {title}', { title: String(d.title) }) : t('Asked for in a message: {title}', { title: String(d.title) })
    case 'awaiting_reply':
      return t('Waiting {time} for our reply', { time: waitedFor(d.hours, words) })
    case 'review_request':
      return t('Trip ended {day}: ask for a review', { day: day(d.endDate) })
    case 'trip_cash': {
      const amount = sum(Math.abs(Number(d.left)), true)
      const name = String(d.name)
      return (Number(d.left) < 0
        ? t('Trip cash: {name} spent {amount} more than given', { name, amount })
        : Number(d.left) > 0
          ? t('Trip cash not settled: {name} has {amount} left', { name, amount })
          : t('Trip cash not settled: {name}', { name })) + others
    }
    case 'trip_cash_waiting':
      return Number(d.count) > 1
        ? t('Trip cash: {count} payments sent by {name} to accept', { count: Number(d.count), name: String(d.name) })
        : t('Trip cash: a payment sent by {name} to accept', { name: String(d.name) })
    case 'supplier_payment': {
      const amount = sum(Number(d.amount), false)
      const name = String(d.name)
      const due = words.day ? words.day(String(d.due)) : new Date(`${String(d.due)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
      return Number(d.overdue) > 0
        ? t('Supplier payment overdue: {name}, {amount} since {day}', { name, amount, day: due }) + others
        : t('Supplier payment due {day}: {name}, {amount}', { name, amount, day: due }) + others
    }
    default:
      // Reached only by a kind this build has never heard of — see iconFor.
      return t('Needs a look')
  }
}

function insertAt(list: AttentionItem[], item: AttentionItem, index: number): AttentionItem[] {
  const key = attentionKey(item)
  if (list.some(i => attentionKey(i) === key)) return list
  const next = [...list]
  next.splice(Math.min(index, next.length), 0, item)
  return next
}

/** One group per trip, where its most pressing row stands. */
export function byTrip(items: AttentionItem[]): AttentionItem[][] {
  const groups = new Map<string, AttentionItem[]>()
  for (const i of items) groups.set(i.bookingId, [...(groups.get(i.bookingId) ?? []), i])
  return [...groups.values()]
}

function Row({ item, inTrip = false, onDismiss }: { item: AttentionItem; inTrip?: boolean; onDismiss: () => void }) {
  const { t } = useI18n()
  const Icon = iconFor(item.type)
  const words = useWords()
  return (
    <li className="group flex items-start gap-1">
      <Link href={item.href} className={`flex flex-1 min-w-0 items-start gap-3 px-1 hover:bg-gray-50 rounded transition-colors ${inTrip ? 'py-1.5' : 'py-2.5'}`}>
        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${item.severity === 'urgent' ? 'text-red-600' : 'text-amber-500'}`} />
        <div className="min-w-0 flex-1">
          {inTrip ? (
            <p className="text-xs leading-5 text-gray-600">{describe(item, words)}</p>
          ) : (
            <>
              <p className="text-sm text-gray-900 truncate">
                {headline(item, words)}
                {item.clientName && item.type !== 'awaiting_reply' && <span className="text-gray-500"> · {item.clientName}</span>}
              </p>
              <p className="text-xs text-gray-500">
                {describe(item, words)}
                {item.startDate && ` · ${t('departs {day}', { day: words.day?.(item.startDate) ?? item.startDate })}`}
              </p>
            </>
          )}
        </div>
        {item.severity === 'urgent' && (
          <span className="text-xs uppercase tracking-wide text-red-700 bg-red-50 border border-red-200 rounded px-1.5 py-0.5 shrink-0">
            {t('urgent')}
          </span>
        )}
      </Link>
      <button
        type="button"
        onClick={onDismiss}
        title={t('Dismiss')}
        aria-label={`${t('Dismiss')}: ${headline(item, words)} — ${describe(item, words)}`}
        className={`p-1 rounded text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0 ${inTrip ? 'mt-0.5' : 'mt-2'}`}
      >
        <X className="w-4 h-4" />
      </button>
    </li>
  )
}

export default function NeedsAttention() {
  const { t, tn } = useI18n()
  const [items, setItems] = useState<AttentionItem[]>([])
  // The sales board's New column (null where the board is off).
  const [enquiries, setEnquiries] = useState<{ total: number; thisWeek: number } | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed' | 'hidden'>('loading')
  // The last row dismissed, kept long enough to undo a mis-click.
  const [undo, setUndo] = useState<{ item: AttentionItem; index: number } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard/attention')
      const json = await res.json().catch(() => ({}))
      if (res.ok && json?.success) {
        setItems(json.data.items)
        setEnquiries(json.data.enquiries ?? null)
        setState('ready')
      } else {
        // 403: not this role's panel — show nothing rather than an error.
        setState(res.status === 403 ? 'hidden' : 'failed')
      }
    } catch {
      setState('failed')
    }
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!undo) return
    const timer = setTimeout(() => setUndo(null), 8000)
    return () => clearTimeout(timer)
  }, [undo])

  const dismiss = useCallback(async (item: AttentionItem, index: number) => {
    const key = attentionKey(item)
    // Optimistic: the row goes now, and comes back if the save fails.
    setItems(prev => prev.filter(i => attentionKey(i) !== key))
    setUndo({ item, index })
    setNotice(null)
    try {
      const res = await fetch('/api/dashboard/attention/dismiss', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, fingerprint: attentionFingerprint(item) }),
      })
      if (!res.ok) throw new Error(String(res.status))
    } catch {
      setItems(prev => insertAt(prev, item, index))
      setUndo(null)
      setNotice(msg('Couldn’t dismiss that just now — please try again.'))
    }
  }, [])

  const restore = useCallback(async () => {
    if (!undo) return
    const { item, index } = undo
    setUndo(null)
    setItems(prev => insertAt(prev, item, index))
    try {
      const res = await fetch('/api/dashboard/attention/dismiss', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: attentionKey(item) }),
      })
      if (!res.ok) throw new Error(String(res.status))
    } catch {
      setItems(prev => prev.filter(i => attentionKey(i) !== attentionKey(item)))
      setNotice(msg('Couldn’t bring that back just now — please try again.'))
    }
  }, [undo])

  const words = useWords()
  const urgent = items.filter(i => i.severity === 'urgent').length

  if (state === 'hidden') return null

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          {t('Needs attention')}
          {urgent > 0 && (
            <span className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
              {tn(urgent, { one: '{count} urgent', other: '{count} urgent' })}
            </span>
          )}
        </h2>
        <span className="text-xs text-gray-400">{t('Upcoming trips')}</span>
      </div>

      {undo && (
        <div className="flex items-center justify-between gap-3 mb-2 px-3 py-2 rounded bg-gray-50 border border-gray-200 text-xs text-gray-600">
          <span className="truncate">{t('Dismissed “{name}”. It comes back if anything changes.', { name: headline(undo.item, words) })}</span>
          <button type="button" onClick={restore} className="font-medium text-gray-900 hover:underline shrink-0">
            {t('Undo')}
          </button>
        </div>
      )}
      {notice && <p className="mb-2 text-xs text-red-700">{t(notice)}</p>}

      {state === 'ready' && enquiries && enquiries.total > 0 && (
        <Link href="/sales-board" className="flex items-start gap-3 py-2.5 px-1 mb-1 border-b border-gray-100 hover:bg-gray-50 rounded transition-colors">
          <UserPlus className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-gray-900">{tn(enquiries.total, { one: '{count} enquiry not answered', other: '{count} enquiries not answered' })}</p>
            <p className="text-xs text-gray-500">{t('{count} from the last 7 days · open the sales board', { count: enquiries.thisWeek })}</p>
          </div>
        </Link>
      )}

      {state === 'loading' ? (
        <div className="space-y-2">
          {[0, 1].map(i => <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />)}
        </div>
      ) : state === 'failed' ? (
        <p className="text-xs text-gray-500">
          {t('This check couldn’t run just now. Everything else on the dashboard is unaffected.')}
        </p>
      ) : items.length === 0 ? (
        <div className="flex items-center gap-2 py-3">
          <CheckCircle2 className="w-4 h-4 text-green-600" />
          <p className="text-sm text-gray-600">{t('Nothing outstanding on upcoming trips.')}</p>
        </div>
      ) : (
        <ul className="divide-y divide-gray-100">
          {byTrip(items).map(group => group.length === 1 ? (
            <Row key={attentionKey(group[0])} item={group[0]} onDismiss={() => dismiss(group[0], items.indexOf(group[0]))} />
          ) : (
            <li key={group[0].bookingId} className="py-2.5">
              <p className="px-1 text-sm text-gray-900 truncate">
                {headline(group[0], words)}
                {group[0].clientName && <span className="text-gray-500"> · {group[0].clientName}</span>}
                {group[0].startDate && <span className="text-xs text-gray-500"> · {t('departs {day}', { day: words.day?.(group[0].startDate) ?? group[0].startDate })}</span>}
              </p>
              <ul>
                {group.map(item => <Row key={attentionKey(item)} item={item} inTrip onDismiss={() => dismiss(item, items.indexOf(item))} />)}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
