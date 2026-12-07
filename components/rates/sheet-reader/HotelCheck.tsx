'use client'

// Step 2 for hotels: what was read, beside the original. A sheet may hold ten
// rooms in each of seven hotels; only the chosen room's prices are shown.

import { VocabSelect } from '@/components/vocabulary'
import { zonesOfCity, type CityZone } from '@/lib/rates/city-zones'
import type { OfferAnswers } from '@/lib/rates/sheet-reader/cruise-sheet'
import { hotelName, hotelsOn, nightPeriods, roomsOf, wrongDays, type HotelLine, type HotelLink, type HotelPeriod, type HotelSheet, type RoomChoice, type SavedHotel } from '@/lib/rates/sheet-reader/hotel-plan'
import { CheckFirst, OtherRules, PeriodRow, PriceRows, WholeSheet, missing } from './SheetParts'
import { Field, INPUT, Notice, Printed, Section } from './ui'

const NEW = '__new__'

export function HotelCheck({ sheet, onSheet, answers, onAnswers, links, onLink, rates, otherHotels, cities, zones }: {
  sheet: HotelSheet
  onSheet: (s: HotelSheet) => void
  answers: OfferAnswers
  onAnswers: (a: OfferAnswers) => void
  /** By the hotel's printed name. */
  links: Record<string, HotelLink>
  onLink: (hotel: string, link: HotelLink) => void
  /** The rates these prices may go to. */
  rates: SavedHotel[]
  /** Hotel name (lower case) → the other supplier it is priced under. */
  otherHotels: Record<string, string>
  cities: string[]
  zones: CityZone[]
}) {
  const setPeriod = (id: string, patch: Partial<HotelPeriod>) => onSheet({ ...sheet, periods: sheet.periods.map(p => (p.id === id ? { ...p, ...patch } : p)) })
  const setLine = (i: number, patch: Partial<HotelLine>) => onSheet({ ...sheet, lines: sheet.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) })
  const hotels = hotelsOn(sheet)
  // Only the dates of the hotels being saved, once any is.
  const used = new Set(hotels.filter(h => links[h]?.isNew || links[h]?.rateId).flatMap(h => sheet.lines.filter(l => l.hotel === h).flatMap(l => l.prices.map(p => p.period))))
  const periods = used.size ? sheet.periods.filter(p => used.has(p.id)) : sheet.periods

  return (
    <div className="space-y-4">
      <CheckFirst unclear={sheet.unclear} periods={nightPeriods(periods)}
        dates={periods.flatMap((p, i) => { const w = !p.datesConfirmed && wrongDays(p); return w ? [`${p.label || `Period ${i + 1}`}: ${w}`] : [] })} />
      <WholeSheet sheet={sheet} answers={answers} onAnswers={onAnswers} />
      <Section title="Dates" hint="Both days are included, unless you tick that the last one is the day of departure.">
        <ul className="divide-y divide-gray-100">
          {periods.map((p, i) => (
            <PeriodRow key={p.id} place="hotel" n={i + 1} period={p} currency={answers.currency} onChange={patch => setPeriod(p.id, patch.ranges ? { ...patch, datesConfirmed: false } : patch)}
              wrongDays={wrongDays(p)} confirmed={p.datesConfirmed} onConfirmed={datesConfirmed => setPeriod(p.id, { datesConfirmed })}
              departs={p.departs} onDeparts={departs => setPeriod(p.id, { departs })} />
          ))}
        </ul>
      </Section>
      {hotels.map(h => links[h] && (
        <HotelSection key={h} hotel={h} sheet={sheet} link={links[h]} onLink={l => onLink(h, l)} onLine={setLine}
          rates={rates} elsewhere={links[h].isNew ? otherHotels[links[h].name.trim().toLowerCase()] : undefined} cities={cities} zones={zones} />
      ))}
      <OtherRules notes={sheet.notes} />
    </div>
  )
}

function HotelSection({ hotel, sheet, link, onLink, onLine, rates, elsewhere, cities, zones }: {
  hotel: string; sheet: HotelSheet; link: HotelLink; onLink: (l: HotelLink) => void; onLine: (i: number, patch: Partial<HotelLine>) => void
  rates: SavedHotel[]; elsewhere: string | undefined; cities: string[]; zones: CityZone[]
}) {
  const rooms = roomsOf(sheet, hotel)
  const chosen = rooms.find(r => r.key === link.room)
  const areas = link.isNew ? zonesOfCity(zones, link.city) : []
  const linked = link.isNew || !!link.rateId
  const sorted = [...rates].sort((a, b) => hotelName(a).localeCompare(hotelName(b)))

  return (
    <Section title={hotel || 'The hotel'}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Hotel in your rates">
          <select value={link.isNew ? NEW : link.rateId} onChange={e => onLink({ ...link, isNew: e.target.value === NEW, rateId: e.target.value === NEW ? '' : e.target.value })} className={`${INPUT} w-full`}>
            <option value="">Leave this hotel out</option>
            {sorted.map(r => <option key={r.id} value={r.id}>{[hotelName(r), r.city].filter(Boolean).join(', ')}</option>)}
            <option value={NEW}>Add as a new hotel</option>
          </select>
        </Field>
        {link.isNew && <>
          <Field label="Name of the new hotel"><input value={link.name} maxLength={120} onChange={e => onLink({ ...link, name: e.target.value })} className={`${INPUT} w-full ${missing(link.name)}`} /></Field>
          <Field label="City">
            <select value={link.city} onChange={e => onLink({ ...link, city: e.target.value, zone: '' })} className={`${INPUT} w-full ${missing(link.city)}`}>
              <option value="">Choose the city</option>{cities.map(c => <option key={c}>{c}</option>)}
            </select>
          </Field>
          {areas.length > 0 && (
            <Field label="Area">
              <select value={link.zone} onChange={e => onLink({ ...link, zone: e.target.value })} className={`${INPUT} w-full ${missing(link.zone)}`}>
                <option value="">Choose the area</option>{[...areas].sort((a, b) => a.rank - b.rank).map(z => <option key={z.id} value={z.key}>{z.label}</option>)}
              </select>
            </Field>
          )}
          <Field label="Tier"><VocabSelect kind="tier" value={link.tier} onChange={tier => onLink({ ...link, tier })} placeholder="Choose the tier" className={`${INPUT} w-full ${missing(link.tier)}`} /></Field>
        </>}
      </div>
      {elsewhere && <div className="mt-3"><Notice tone="amber">This hotel already has rates under {elsewhere}. If these prices are from the same supplier, start again with that one.</Notice></div>}
      {linked && (
        <div className="mt-4 grid gap-4 border-t border-gray-100 pt-4 sm:grid-cols-[2fr_1fr]">
          <Field label={rooms.length > 1 ? `Room to save (1 of ${rooms.length})` : 'Room to save'}>
            <select value={link.room} onChange={e => onLink({ ...link, room: e.target.value, board: rooms.find(r => r.key === e.target.value)?.board ?? '' })} className={`${INPUT} w-full ${missing(link.room)}`}>
              <option value="">Choose one room</option>
              {rooms.map(r => <option key={r.key} value={r.key}>{roomLabel(r, rooms, sheet)}</option>)}
            </select>
          </Field>
          {chosen && <Field label="Meals in the price"><VocabSelect kind="board_basis" value={link.board} onChange={board => onLink({ ...link, board })} placeholder="Choose the meal plan" className={`${INPUT} w-full ${missing(link.board)}`} /></Field>}
        </div>
      )}
      {linked && chosen && <div className="mt-4 space-y-4">{chosen.lines.map(i => <RoomCard key={i} line={sheet.lines[i]} periods={sheet.periods} onChange={patch => onLine(i, patch)} />)}</div>}
    </Section>
  )
}

/** "Classic City · double 70": the first price helps to tell rooms apart. */
function roomLabel(r: RoomChoice, all: RoomChoice[], sheet: HotelSheet): string {
  const first = sheet.lines[r.lines[0]].prices.find(p => p.double)?.double
  const board = all.some(o => o !== r && o.room === r.room) && r.board ? `, ${r.board.replaceAll('_', ' ').toUpperCase()}` : ''
  return `${r.room || 'Room without a name'}${board}${first ? ` · double ${first}` : ''}`
}

function RoomCard({ line, periods, onChange }: { line: HotelLine; periods: HotelPeriod[]; onChange: (p: Partial<HotelLine>) => void }) {
  return (
    <article className="rounded-lg border border-gray-200" aria-label={line.room}>
      <div className="rounded-t-lg bg-gray-50 p-3">
        <h3 className="text-sm font-semibold text-gray-900">{line.room || 'Room without a name'}{line.passport === 'eu' ? ' · EU passports' : line.passport === 'non_eu' ? ' · Non-EU passports' : ''}</h3>
        {line.where && <p className="text-xs text-gray-500">{line.where}</p>}
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Field label="Prices are per">
            <select value={line.unit} onChange={e => onChange({ unit: e.target.value as HotelLine['unit'] })} className={`${INPUT} w-full ${missing(line.unit)}`}>
              <option value="">Choose</option><option value="per_person">Person sharing</option><option value="per_cabin">Whole room</option>
            </select>
          </Field>
          <Field label="For">
            <select value={line.time} onChange={e => onChange({ time: e.target.value as HotelLine['time'] })} className={`${INPUT} w-full ${missing(line.time)}`}>
              <option value="">Choose</option><option value="per_night">One night</option><option value="per_cruise">Whole stay</option>
            </select>
          </Field>
          {line.time === 'per_cruise' && (
            <Field label="Nights">
              <input value={line.nights ?? ''} inputMode="numeric" onChange={e => { const n = parseInt(e.target.value, 10); onChange({ nights: n >= 1 && n <= 60 ? n : null }) }} className={`${INPUT} w-full ${missing(String(line.nights ?? ''))}`} />
            </Field>
          )}
        </div>
        <Printed>{line.basis_source}</Printed>
      </div>
      <PriceRows line={line} periods={nightPeriods(periods)} nights={line.nights ? [line.nights] : []} place="hotel" onChange={prices => onChange({ prices })} />
    </article>
  )
}
