'use client'

// The group's arrival and departure flight: on the booking for the office, on
// the trip page for the traveller (in the page's language).

import { useCallback, useEffect, useState } from 'react'
import { Plane } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { useTripWords } from '@/components/customer-page/TripWords'
import { DIRECTIONS, FLIGHT_WORDS, flightLine, type Direction, type Flight, type FlightFields } from '@/lib/flights/flight'

type Shown = FlightFields & { direction: Direction } & Partial<Pick<Flight, 'entered_via' | 'updated_at'>>
const EMPTY: FlightFields = { flight_number: null, flight_date: null, flight_time: null, airport: null, note: null }

type FlightWords = Record<(typeof FLIGHT_WORDS)[number], string>
const sayAll = (words: FlightWords, t: (english: string) => string) =>
  Object.fromEntries(FLIGHT_WORDS.map(k => [k, t(words[k])])) as FlightWords

export default function FlightsForm({ endpoint, intro, office = false, readOnly = false, onSaved }: {
  endpoint: string
  /** Said under the title; the traveller's own words when left out. */
  intro?: string
  office?: boolean
  readOnly?: boolean
  onSaved?: () => void
}) {
  const { t } = useI18n()
  const own = useTripWords()
  // The office reads the same words in its own language.
  const w = office ? sayAll(own, t) : own
  const [flights, setFlights] = useState<Shown[] | null>(null)
  const [locked, setLocked] = useState(false)
  const [failed, setFailed] = useState(false)
  const [editing, setEditing] = useState<Direction | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      const res = await fetch(endpoint)
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error()
      setFlights(json.flights)
      setLocked(json.locked)
      if (window.location.hash === '#flights') document.getElementById('flights')?.scrollIntoView({ block: 'center' })
    } catch {
      setFailed(true)
    }
  }, [endpoint])
  useEffect(() => { load() }, [load])

  const save = async (direction: Direction, form: FormData) => {
    setBusy(true)
    setNotice(null)
    try {
      const res = await fetch(endpoint, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...Object.fromEntries(form), direction }),
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok && json.success) {
        setFlights(json.flights)
        setEditing(null)
        setNotice({ ok: true, text: office ? t('Saved.') : w.saved })
        onSaved?.()
      } else setNotice({ ok: false, text: (office && json.error && t(json.error)) || (res.status === 400 ? w.flightCheck : w.saveFailed) })
    } catch {
      setNotice({ ok: false, text: w.saveFailed })
    }
    setBusy(false)
  }

  const input = 'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg'
  return (
    <section id="flights" className={`bg-white border border-gray-200 rounded-xl ${office ? 'p-6' : 'p-4'}`}>
      <h2 className={`flex items-center gap-2 font-semibold text-gray-900 ${office ? 'text-lg' : 'text-sm'}`}><Plane className="h-4 w-4 text-gray-400" /> {office ? t('Flights') : w.flightsTitle}</h2>
      <p className={`mt-0.5 text-gray-500 ${office ? 'text-sm' : 'text-xs'}`}>{intro ?? w.flightsText}</p>
      {failed && <p className="mt-3 text-sm text-red-600">{w.flightsLoadFailed} {office && <button type="button" onClick={load} className="font-medium underline">{t('Try again')}</button>}</p>}
      {notice && <p role="status" className={`mt-2 text-xs ${notice.ok ? 'text-green-700' : 'text-red-600'}`}>{notice.text}</p>}
      {!failed && !flights && <p className="mt-3 text-sm text-gray-500">{w.loading}</p>}
      {!failed && flights && (
        <ul className="mt-2 divide-y divide-gray-100">
          {DIRECTIONS.map(direction => {
            const f = flights.find(x => x.direction === direction)
            const label = direction === 'arrival' ? w.flightArrival : w.flightDeparture
            const v = f ?? EMPTY
            return (
              <li key={direction} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900">{label}</p>
                    <p className="text-sm text-gray-600 break-words">{f ? flightLine(f) || f.note : w.flightNotYet}</p>
                    {f?.note && flightLine(f) && <p className="text-xs text-gray-500 break-words">{f.note}</p>}
                    {office && f?.entered_via && <p className="text-xs text-gray-500">{f.entered_via === 'traveller' ? t('Entered by the traveller') : t('Entered by the office')}{f.updated_at ? `, ${f.updated_at.slice(0, 10)}` : ''}</p>}
                  </div>
                  {!locked && !readOnly && editing !== direction && (
                    <button type="button" onClick={() => { setEditing(direction); setNotice(null) }} aria-label={`${f ? w.flightChange : w.add}: ${label}`} className="shrink-0 px-2.5 py-1 text-xs font-medium text-[#647C47] border border-[#647C47]/40 rounded-md hover:bg-[#647C47]/5">
                      {f ? w.flightChange : w.add}
                    </button>
                  )}
                </div>
                {editing === direction && (
                  <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); save(direction, new FormData(e.currentTarget)) }}>
                    {([
                      ['flight_number', w.flightNumber, 'text', 12], ['airport', w.flightAirport, 'text', 80], ['flight_date', w.flightDate, 'date', 10],
                      ['flight_time', direction === 'arrival' ? w.flightLands : w.flightLeaves, 'time', 8], ['note', w.flightNote, 'text', 300],
                    ] as const).map(([name, text, type, max]) => (
                      <label key={name} className={`block text-xs font-medium text-gray-600 ${name === 'note' ? 'sm:col-span-2' : ''}`}>
                        <span className="mb-1 block">{text}</span>
                        <input name={name} type={type} maxLength={max} defaultValue={(name === 'flight_time' ? v.flight_time?.slice(0, 5) : v[name]) ?? ''} className={input} />
                      </label>
                    ))}
                    <div className="flex items-center gap-3 sm:col-span-2">
                      <button type="submit" disabled={busy} className="px-3 py-2 text-sm font-medium text-white bg-[#647C47] rounded-lg hover:bg-[#4f6238] disabled:opacity-50">{busy ? w.saving : w.flightSave}</button>
                      <button type="button" onClick={() => setEditing(null)} className="px-2 py-2 text-sm text-gray-500">{w.cancel}</button>
                    </div>
                  </form>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
