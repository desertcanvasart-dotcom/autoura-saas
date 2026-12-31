'use client'

import { useCallback, useEffect, useState } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import Link from 'next/link'
import { ArrowLeft, ChevronDown, ChevronUp, MessageCircle, Radio } from 'lucide-react'
import TripTimeline from '@/app/components/TripTimeline'
import TravellerChat from '@/app/components/TravellerChat'
import PushToggle from '@/components/PushToggle'

// ============================================
// /ops — the phone-first ops board (PWA start_url)
// ============================================
// The coordinator's pocket view: every trip on the ground today, tap one to
// expand its full timeline — the same TripTimeline the itinerary page uses,
// quick-log bar included. Session-protected like the rest of the app; the
// PWA install just pins this page to the phone's home screen.

interface TodayTrip {
  id: string
  trip_name: string | null
  client_name: string | null
  start_date: string | null
  end_date: string | null
  latest_event: { event_kind: string; occurred_at: string; actor_name: string | null } | null
  unread_messages: number
}

const KIND_LABEL: Record<string, string> = {
  departed: msg('Departed'), en_route: msg('En route'), arrived: msg('Arrived'),
  picked_up: msg('Picked up'), dropped_off: msg('Dropped off'),
  checked_in: msg('Checked in'), checked_out: msg('Checked out'),
  completed: msg('Completed'), delayed: msg('Running late'), note: msg('Note'),
}

export default function OpsPage() {
  const { t, tn } = useI18n()
  const [trips, setTrips] = useState<TodayTrip[] | null>(null)
  const [open, setOpen] = useState<Set<string>>(new Set())

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/trip-events/today')
      const data = await res.json()
      if (res.ok && data.success) setTrips(data.trips)
      else setTrips(prev => prev ?? [])
    } catch {
      setTrips(prev => prev ?? [])
    }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 30000)
    return () => clearInterval(t)
  }, [load])

  const toggle = (id: string) =>
    setOpen(prev => {
      const n = new Set(prev)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const fmtTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    } catch { return iso }
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="bg-gray-900 text-white px-4 py-4 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="text-gray-400 hover:text-white" title={t('Back to dashboard')}>
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <Radio className="w-5 h-5 text-green-400" />
          <div>
            <h1 className="text-2xl font-semibold leading-tight text-white">{t('Today on the ground')}</h1>
            <p className="text-xs text-gray-400">
              {trips === null ? t('Loading…') : `${tn(trips.length, { one: '{count} active trip', other: '{count} active trips' })} · ${t('updates every 30s')}`}
            </p>
          </div>
          <div className="ml-auto">
            <PushToggle />
          </div>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-3 py-4 space-y-3">
        {trips !== null && trips.length === 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-5 text-sm text-gray-500">
            <p>{t('No trips on the ground today.')}</p>
            <p className="mt-2 text-xs text-gray-400">
              {t("Trips appear here when an itinerary's dates include today. Assign a guide or driver, copy their staff link from the itinerary page, and their taps show up live — here, on the trip timeline, and on the client's page.")}
            </p>
          </div>
        )}

        {(trips ?? []).map(trip => (
          <div key={trip.id} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <button onClick={() => toggle(trip.id)} className="w-full text-left px-4 py-3 flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-900 truncate">
                  {trip.trip_name || t('Trip')}
                  {trip.client_name && <span className="font-normal text-gray-500"> · {trip.client_name}</span>}
                </p>
                <p className="text-xs mt-0.5 text-gray-600">
                  {trip.latest_event ? (
                    <>
                      <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle ${
                        trip.latest_event.event_kind === 'delayed' ? 'bg-amber-500' : 'bg-green-500'
                      }`} />
                      {t(KIND_LABEL[trip.latest_event.event_kind] ?? trip.latest_event.event_kind, undefined, 'trip')}
                      {trip.latest_event.actor_name && <> — {trip.latest_event.actor_name === 'Office' ? t('Office') : trip.latest_event.actor_name}</>}
                      {' · '}{fmtTime(trip.latest_event.occurred_at)}
                    </>
                  ) : (
                    <span className="text-gray-400">{t('No checkpoints yet')}</span>
                  )}
                </p>
              </div>
              {trip.unread_messages > 0 && (
                <span
                  className="shrink-0 flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary-600 text-white text-xs font-semibold"
                  title={t('Unanswered traveller messages')}
                >
                  <MessageCircle className="w-3 h-3" />
                  {trip.unread_messages}
                </span>
              )}
              {open.has(trip.id) ? (
                <ChevronUp className="w-4 h-4 shrink-0 text-gray-400" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0 text-gray-400" />
              )}
            </button>
            {open.has(trip.id) && (
              <div className="border-t border-gray-100 p-1 space-y-1">
                <TripTimeline itineraryId={trip.id} />
                {/* Same thread as the itinerary page and the traveller's share
                    page; opening it here marks their messages read. */}
                <TravellerChat itineraryId={trip.id} />
              </div>
            )}
          </div>
        ))}
      </div>
    </main>
  )
}
