'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { MapPin, MessageCircle, Radio } from 'lucide-react'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { msg } from '@/lib/i18n/core'
import { useI18n } from '@/components/i18n/LanguageProvider'

// ============================================
// TODAY ON THE GROUND — the ops-board seed
// ============================================
// Every trip running today, each with its latest checkpoint. This is the
// cross-trip view: the per-trip timeline lives on the itinerary page; this
// card answers "is anything happening out there right now?" from the
// dashboard, without opening ten tabs.

interface TodayTrip {
  id: string
  trip_name: string | null
  client_name: string | null
  start_date: string | null
  end_date: string | null
  latest_event: {
    event_kind: string
    occurred_at: string
    actor_name: string | null
    lat: number | null
    lng: number | null
  } | null
  unread_messages: number
}

const KIND_LABEL: Record<string, string> = {
  departed: msg('Departed'), en_route: msg('En route'), arrived: msg('Arrived'),
  picked_up: msg('Picked up'), dropped_off: msg('Dropped off'),
  checked_in: msg('Checked in'), checked_out: msg('Checked out'),
  completed: msg('Completed'), delayed: msg('Running late'), note: msg('Note'),
}

export default function TodayOnTheGround() {
  const { t, tn, locale } = useI18n()
  const [trips, setTrips] = useState<TodayTrip[] | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/trip-events/today')
      const data = await res.json()
      if (res.ok && data.success) setTrips(data.trips)
      else setTrips(prev => prev ?? [])   // first load failed: show empty, not spinner
    } catch {
      setTrips(prev => prev ?? [])
    }
  }, [])

  useEffect(() => {
    load()
    const timer = setInterval(load, 60000)
    return () => clearInterval(timer)
  }, [load])

  const fmtTime = (iso: string) => {
    try {
      const d = new Date(iso)
      const today = new Date().toDateString() === d.toDateString()
      return today
        ? d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
        : d.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
    } catch { return iso }
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
          <Radio className="w-4 h-4 text-primary-600" />
          {t('Today on the ground')}
        </h3>
        <span className="text-xs text-gray-400">
          {trips !== null && trips.length > 0 && <>{tn(trips.length, { one: '{count} active trip', other: '{count} active trips' })} · </>}
          <Link href="/ops" className="underline hover:text-gray-600">{t('ops view')}</Link>
        </span>
      </div>

      {trips === null ? (
        <p className="text-sm text-gray-400 py-3 text-center">{t('Loading…')}</p>
      ) : trips.length === 0 ? (
        <div className="py-3 text-sm text-gray-500">
          <p>{t('No trips on the ground today.')}</p>
          <p className="mt-1.5 text-xs text-gray-400">
            <SentenceWith text={t("When an itinerary's dates include today, it appears here with its latest checkpoint — assign a guide or driver on the {link}, copy their staff link, and their taps show up live.")}
              parts={{ link: <Link href="/itineraries" className="underline">{t('itinerary page')}</Link> }} />
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-gray-100">
          {trips.map(trip => (
            <li key={trip.id}>
              <Link
                href={`/itineraries/${trip.id}`}
                className="flex items-center gap-3 py-2.5 hover:bg-gray-50 -mx-2 px-2 rounded transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {trip.trip_name || t('Trip')}
                    {trip.client_name && <span className="font-normal text-gray-500"> · {trip.client_name}</span>}
                  </p>
                  <p className="text-xs mt-0.5">
                    {trip.latest_event ? (
                      <span className="text-gray-600">
                        <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle ${
                          trip.latest_event.event_kind === 'delayed' ? 'bg-amber-500' : 'bg-green-500'
                        }`} />
                        {t(KIND_LABEL[trip.latest_event.event_kind] ?? trip.latest_event.event_kind)}
                        {trip.latest_event.actor_name && <> — {trip.latest_event.actor_name}</>}
                        {' · '}{fmtTime(trip.latest_event.occurred_at)}
                      </span>
                    ) : (
                      <span className="text-gray-400">
                        <span className="inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle bg-gray-300" />
                        {t('No checkpoints yet')}
                      </span>
                    )}
                  </p>
                </div>
                {trip.unread_messages > 0 && (
                  <span
                    className="shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-primary-600 text-white text-xs font-semibold"
                    title={t('Unanswered traveller messages')}
                  >
                    <MessageCircle className="w-3 h-3" />
                    {trip.unread_messages}
                  </span>
                )}
                {trip.latest_event?.lat != null && trip.latest_event?.lng != null && (
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-gray-400" />
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
