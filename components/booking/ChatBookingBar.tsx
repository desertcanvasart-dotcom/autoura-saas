'use client'

// ============================================
// The customer's booking, beside their conversation
// ============================================
// An extra agreed in a chat reached the booking only when somebody opened it
// and typed it in. This shows the trip where the talking happens, with the
// booking's own extras panel one click away. Nothing for a customer with no
// trip ahead.

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { CalendarDays, Sparkles, X } from 'lucide-react'
import { useBookingWords } from '@/components/booking/useBookingWords'
import BookingExtrasPanel from '@/components/BookingExtrasPanel'
import type { ChatRef } from '@/lib/extras-chat/chat-ref'

interface ChatBooking {
  id: string
  booking_number: string | null
  trip_name: string | null
  start_date: string | null
  waiting: number
}

export default function ChatBookingBar({ lookup, chat, refreshKey, ask, onAskDone, onBookings, onOffer, className = '' }: {
  /** Which customer: one of whatsapp | client | email | phone (GET /api/bookings/for-chat). */
  lookup: Partial<Record<'whatsapp' | 'client' | 'email' | 'phone', string | null>>
  chat: Omit<ChatRef, 'words'>
  /** Changes when a message arrives, to look again. */
  refreshKey?: string | number
  /** A message the person chose "Add as extra" on. */
  ask?: string | null
  onAskDone?: () => void
  /** How many trips were found. */
  onBookings?: (count: number) => void
  onOffer?: (text: string) => void
  className?: string
}) {
  const { t, tn, day } = useBookingWords()
  const [bookings, setBookings] = useState<ChatBooking[]>([])
  const [chosen, setChosen] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const query = new URLSearchParams(
    Object.entries(lookup).filter((e): e is [string, string] => Boolean(e[1]))
  ).toString()

  const load = useCallback(async (alive: () => boolean = () => true) => {
    if (!query) { setBookings([]); return }
    const res = await fetch(`/api/bookings/for-chat?${query}`).catch(() => null)
    const body = res?.ok ? await res.json().catch(() => null) : null
    if (alive() && body) setBookings(body.bookings ?? [])
  }, [query])
  useEffect(() => {
    let alive = true
    void load(() => alive)
    return () => { alive = false }
  }, [load, refreshKey])
  // A message is read a few seconds after it arrives: look once more.
  useEffect(() => {
    if (refreshKey === undefined) return
    const later = setTimeout(() => { void load() }, 20_000)
    return () => clearTimeout(later)
  }, [load, refreshKey])
  useEffect(() => { onBookings?.(bookings.length) }, [bookings.length, onBookings])

  const showing = open || Boolean(ask)
  const close = useCallback(() => { setOpen(false); onAskDone?.() }, [onAskDone])
  useEffect(() => {
    if (!showing) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showing, close])

  if (!bookings.length) return null
  const booking = bookings.find(b => b.id === chosen) ?? bookings.find(b => b.waiting > 0) ?? bookings[0]
  const label = (b: ChatBooking) =>
    [b.booking_number, b.start_date && day(b.start_date)].filter(Boolean).join(' · ')

  const picker = bookings.length > 1 && (
    <select aria-label={t('Which booking')} value={booking.id} onChange={e => setChosen(e.target.value)}
      className="text-xs border border-gray-300 rounded-lg px-2 py-1 bg-white max-w-[14rem]">
      {bookings.map(b => <option key={b.id} value={b.id}>{label(b)}</option>)}
    </select>
  )

  return (
    <>
      <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 bg-white border-b border-gray-200 text-sm ${className}`} data-testid="chat-booking-bar">
        <CalendarDays className="w-4 h-4 text-primary-500 flex-shrink-0" />
        {picker || null}
        <Link href={`/bookings/${booking.id}`} className="min-w-0 truncate text-gray-900 hover:underline">
          {!picker && <span className="font-medium">{label(booking)}</span>}
          {booking.trip_name && <span className="text-gray-600"> {booking.trip_name}</span>}
        </Link>
        <button type="button" onClick={() => setOpen(true)}
          className={`ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border ${booking.waiting ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100' : 'text-primary-500 border-primary-500 hover:bg-[#e8ede3]'}`}>
          <Sparkles className="w-3.5 h-3.5" />
          {booking.waiting ? tn(booking.waiting, { one: '{count} extra to add', other: '{count} extras to add' }) : t('Extras')}
        </button>
      </div>

      {showing && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={close}>
          <div role="dialog" aria-modal="true" aria-label={t('Extras on the booking')} onClick={e => e.stopPropagation()}
            className="bg-white w-full max-w-xl h-full overflow-y-auto p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="min-w-0">
                {picker || <p className="text-sm font-medium text-gray-900">{label(booking)}</p>}
                {booking.trip_name && <p className="text-xs text-gray-600 truncate">{booking.trip_name}</p>}
              </div>
              <button type="button" onClick={close} aria-label={t('Close')} className="p-2 rounded-lg hover:bg-gray-100"><X className="w-4 h-4 text-gray-500" /></button>
            </div>
            <BookingExtrasPanel key={booking.id + (ask ?? '')} bare bookingId={booking.id}
              chat={{ ...chat, words: ask?.trim().slice(0, 300) || null }}
              onChanged={() => { void load() }}
              onOffer={onOffer && (text => { onOffer(text); close() })} />
          </div>
        </div>
      )}
    </>
  )
}
