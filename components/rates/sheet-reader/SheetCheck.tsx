'use client'

// Step 2: what was read, beside the original. Everything can be corrected;
// what the sheet does not say is asked, never assumed.

import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { VocabSelect } from '@/components/vocabulary'
import { useDestinationCities } from '@/hooks/useDestinationCities'
import { PREFERRED_FIRST, SUPPORTED_CURRENCIES } from '@/lib/currency'
import { sailingDaysLabel } from '@/lib/rates/cruise-sailing'
import { clashingRanges, nightlyPrice, periodName, sheetAmount, type CruiseSheet, type OfferAnswers, type Passport, type SheetLine, type SheetPeriod, type SheetPrice } from '@/lib/rates/sheet-reader/cruise-sheet'
import { cabinKey, ratesOfShip, sailingKey, sailingsFor, type Sailing, type SavedCruise, type ShipLink } from '@/lib/rates/sheet-reader/cruise-plan'
import { Field, INPUT, Notice, PLAIN, Printed, Section } from './ui'

const CURRENCIES = [...PREFERRED_FIRST, ...SUPPORTED_CURRENCIES.filter(c => !PREFERRED_FIRST.includes(c))]
const NEW = '__new__'
const PASSPORTS: Array<[Passport, string]> = [['all', 'All passports'], ['eu', 'EU passports only'], ['non_eu', 'Non-EU passports only']]
const nightsText = (n: number[]) => `${n.join(' or ')} ${n.length === 1 && n[0] === 1 ? 'night' : 'nights'}`

const readNights = (v: string) => [...new Set((v.match(/\d+/g) ?? []).map(Number).filter(n => n >= 1 && n <= 60))].sort((a, b) => a - b)

export function SheetCheck({ sheet, onSheet, answers, onAnswers, links, onLink, onShip, cabins, onCabin, rates, otherShips }: {
  sheet: CruiseSheet
  onSheet: (s: CruiseSheet) => void
  answers: OfferAnswers
  onAnswers: (a: OfferAnswers) => void
  links: Record<string, ShipLink>
  onLink: (sheetShip: string, link: ShipLink) => void
  /** A different saved ship was chosen: its cruises are ticked afresh. */
  onShip: (sheetShip: string, name: string) => void
  cabins: Record<string, string>
  onCabin: (key: string, cabin: string) => void
  /** This supplier's rates. */
  rates: SavedCruise[]
  /** Ship name (lower case) → the other supplier it is priced under. */
  otherShips: Record<string, string>
}) {
  const ships = [...new Set(sheet.lines.map(l => l.ship))]
  const asksPassport = sheet.lines.some(l => l.passport !== 'eu' && l.passport !== 'non_eu')
  const clashes = clashingRanges(sheet.periods)
  const setPeriod = (id: string, patch: Partial<SheetPeriod>) => onSheet({ ...sheet, periods: sheet.periods.map(p => (p.id === id ? { ...p, ...patch } : p)) })
  const setLine = (i: number, patch: Partial<SheetLine>) => onSheet({ ...sheet, lines: sheet.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) })

  return (
    <div className="space-y-4">
      {(sheet.unclear.length > 0 || clashes.length > 0) && (
        <Notice tone="amber">
          <p className="font-medium">Check these against the original</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {clashes.map(c => (
              <li key={`${c.name}${c.dates}`}>
                {c.name === c.dates ? c.dates : `${c.name}, ${c.dates}`} shares days with {c.others.length > 2 ? `${c.others.length} other periods` : c.others.join(' and ')}. Is a date wrong? On shared days the shorter period sets the price.
              </li>
            ))}
            {sheet.unclear.map((u, i) => <li key={i}>{u}</li>)}
          </ul>
        </Notice>
      )}

      <Section title="The whole sheet">
        <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
          <div>
            <Field label="Currency">
              <select value={answers.currency} onChange={e => onAnswers({ ...answers, currency: e.target.value })} className={`${INPUT} w-full`}>
                <option value="">Choose</option>
                {CURRENCIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Printed>{sheet.currency_source}</Printed>
          </div>
          {asksPassport && (
            <fieldset>
              <legend className="mb-1 text-xs font-medium text-gray-600">Which passports are these prices for?</legend>
              <div className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1">
                {PASSPORTS.map(([v, label]) => (
                  <label key={v} className="inline-flex items-center gap-1.5 text-sm text-gray-800">
                    <input type="radio" name="passport" checked={answers.passport === v} onChange={() => onAnswers({ ...answers, passport: v })} />{label}
                  </label>
                ))}
              </div>
              <Printed>{sheet.passport_source}</Printed>
              {answers.passport === 'eu' && <p className="mt-1 text-xs text-gray-600">On new dates, other passports pay the EU price until you add theirs.</p>}
            </fieldset>
          )}
        </div>
      </Section>

      {ships.map(ship => links[ship] && (
        <ShipSection key={ship} ship={ship} sheet={sheet} link={links[ship]} rates={rates} otherShips={otherShips}
          onLink={l => onLink(ship, l)} onShip={name => onShip(ship, name)} />
      ))}

      <Section title="Dates" hint="Both days are included.">
        <ul className="divide-y divide-gray-100">
          {sheet.periods.map((p, i) => <PeriodRow key={p.id} n={i + 1} period={p} currency={answers.currency} onChange={patch => setPeriod(p.id, patch)} />)}
        </ul>
      </Section>

      <Section title="Cabins and prices" hint="Prices as printed. What will be saved, per person per night, is worked out under each one.">
        <div className="space-y-4">
          {sheet.lines.map((line, i) => (
            <LineCard key={i} line={line} sheet={sheet} showShip={ships.length > 1} nights={tickedNights(sheet, line, links[line.ship], rates)}
              cabin={cabins[cabinKey(line.ship, line.cabin)] ?? ''} onCabin={c => onCabin(cabinKey(line.ship, line.cabin), c)}
              onChange={patch => setLine(i, patch)} onRemove={() => onSheet({ ...sheet, lines: sheet.lines.filter((_, j) => j !== i) })} />
          ))}
        </div>
      </Section>

      {sheet.notes.length > 0 && (
        <Section title="Other rules on the sheet" hint="For you to read. These are not saved in the rates.">
          <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">{sheet.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </Section>
      )}
    </div>
  )
}

/** The lengths a line's sums are shown for: the ticked cruises it prices. */
function tickedNights(sheet: CruiseSheet, line: SheetLine, link: ShipLink | undefined, rates: SavedCruise[]): number[] {
  const ticked = link ? sailingsFor(sheet, line.ship, ratesOfShip(rates, link), link.added).filter(s => link.sailings.includes(s.key) && s.nights.length === 1).map(s => s.nights[0]) : []
  const own = ticked.filter(n => !line.nights.length || line.nights.includes(n))
  return [...new Set(own.length ? own : line.nights)].sort((a, b) => a - b)
}

function ShipSection({ ship, sheet, link, rates, otherShips, onLink, onShip }: {
  ship: string; sheet: CruiseSheet; link: ShipLink; rates: SavedCruise[]; otherShips: Record<string, string>
  onLink: (l: ShipLink) => void; onShip: (name: string) => void
}) {
  const saved = [...new Set(rates.filter(r => r.is_active !== false).map(r => r.ship_name))].sort()
  const own = ratesOfShip(rates, link)
  const sailings = sailingsFor(sheet, ship, own, link.added)
  const [adding, setAdding] = useState(false)
  const elsewhere = link.isNew ? otherShips[link.name.trim().toLowerCase()] : undefined
  const toggle = (key: string) => onLink({ ...link, sailings: link.sailings.includes(key) ? link.sailings.filter(k => k !== key) : [...link.sailings, key] })

  return (
    <Section title={ship || 'The ship'}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ship in your rates">
          <select value={link.isNew ? NEW : link.name} onChange={e => (e.target.value === NEW ? onLink({ name: ship, isNew: true, sailings: [], added: [], tier: '' }) : onShip(e.target.value))} className={`${INPUT} w-full`}>
            <option value="">Choose the ship</option>
            {saved.map(s => <option key={s}>{s}</option>)}
            <option value={NEW}>Add as a new ship</option>
          </select>
        </Field>
        {link.isNew && <Field label="Name of the new ship"><input value={link.name} maxLength={120} onChange={e => onLink({ ...link, name: e.target.value })} className={`${INPUT} w-full`} /></Field>}
        {(link.isNew || link.name) && (
          <Field label={link.isNew ? 'Tier' : 'Tier for any new rates'}>
            <VocabSelect kind="tier" value={link.tier} onChange={tier => onLink({ ...link, tier })} placeholder="Choose the tier" className={`${INPUT} w-full`} />
          </Field>
        )}
      </div>
      {elsewhere && <div className="mt-3"><Notice tone="amber">This ship already has rates under {elsewhere}. If it is the same ship, start again with that supplier.</Notice></div>}
      {(link.isNew || link.name) && (
        <fieldset className="mt-4">
          <legend className="text-xs font-medium text-gray-600">Which cruises are these prices for?</legend>
          <div className="mt-1 space-y-1">
            {sailings.map(s => (
              <label key={s.key} className="flex items-start gap-2 text-sm text-gray-800">
                <input type="checkbox" className="mt-0.5" checked={link.sailings.includes(s.key)} onChange={() => toggle(s.key)} />
                <span>{nightsText(s.nights)}, {s.embark} to {s.disembark}{s.days.length > 0 && <span className="text-gray-500"> · {sailingDaysLabel(s.days)}</span>}{!s.saved && <span className="ml-1.5 rounded bg-primary-50 px-1.5 py-0.5 text-xs font-medium text-primary-700">Not in your rates yet</span>}</span>
              </label>
            ))}
            {sailings.length === 0 && <p className="text-sm text-gray-500">The sheet names no cruises. Add the ones these prices are for.</p>}
          </div>
          {adding
            ? <AddSailing onCancel={() => setAdding(false)} onAdd={s => { setAdding(false); const known = sailings.some(x => x.key === s.key); onLink({ ...link, added: known ? link.added : [...link.added, s], sailings: [...new Set([...link.sailings, s.key])] }) }} />
            : <button type="button" onClick={() => setAdding(true)} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:underline"><Plus className="h-4 w-4" />Add a cruise</button>}
        </fieldset>
      )}
    </Section>
  )
}

function AddSailing({ onAdd, onCancel }: { onAdd: (s: Sailing) => void; onCancel: () => void }) {
  const { cities } = useDestinationCities()
  const [nights, setNights] = useState(''), [embark, setEmbark] = useState(''), [disembark, setDisembark] = useState('')
  const n = readNights(nights)
  const city = (label: string, value: string, set: (v: string) => void) => (
    <Field label={label}><select value={value} onChange={e => set(e.target.value)} className={`${INPUT} w-full`}><option value="">Choose</option>{cities.map(c => <option key={c}>{c}</option>)}</select></Field>
  )
  return (
    <div className="mt-2 flex flex-wrap items-end gap-2 rounded-lg bg-gray-50 p-3">
      <Field label="Nights" className="w-20"><input value={nights} inputMode="numeric" onChange={e => setNights(e.target.value)} className={`${INPUT} w-full`} /></Field>
      {city('From', embark, setEmbark)}{city('To', disembark, setDisembark)}
      <button type="button" disabled={n.length !== 1 || !embark || !disembark} className={PLAIN} onClick={() => onAdd({ key: sailingKey(n, embark, disembark), nights: n, embark, disembark, days: [], saved: false })}>Add</button>
      <button type="button" onClick={onCancel} className="h-9 px-2 text-sm text-gray-600 hover:underline">Cancel</button>
    </div>
  )
}

function PeriodRow({ n, period, currency, onChange }: { n: number; period: SheetPeriod; currency: string; onChange: (p: Partial<SheetPeriod>) => void }) {
  const setRange = (i: number, patch: Partial<{ from: string; to: string }>) => onChange({ ranges: period.ranges.map((r, j) => (j === i ? { ...r, ...patch } : r)) })
  const otherCurrency = period.guide && period.guide_currency && currency && period.guide_currency !== currency
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start gap-3">
        <Field label="Name" className="w-full sm:w-32"><input value={period.label} maxLength={80} placeholder={`Period ${n}`} onChange={e => onChange({ label: e.target.value })} className={`${INPUT} w-full`} /></Field>
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-gray-600">Dates</span>
          {period.ranges.map((r, i) => (
            <div key={i}>
              <div className="flex items-center gap-1.5">
                <input type="date" aria-label="From" value={r.from} onChange={e => setRange(i, { from: e.target.value })} className={`${INPUT} w-[8.6rem] ${r.from ? '' : 'border-red-400'}`} />
                <span className="text-gray-400">–</span>
                <input type="date" aria-label="To" value={r.to} onChange={e => setRange(i, { to: e.target.value })} className={`${INPUT} w-[8.6rem] ${r.to && r.to >= r.from ? '' : 'border-red-400'}`} />
                {period.ranges.length > 1 && <button type="button" aria-label="Remove these dates" onClick={() => onChange({ ranges: period.ranges.filter((_, j) => j !== i) })} className="p-1 text-gray-400 hover:text-red-600"><X className="h-4 w-4" /></button>}
              </div>
              {r.from && r.from === r.to && <p className="mt-0.5 max-w-xs text-xs text-amber-800">One sailing only. Quotes look up the price by the trip’s first day, so start these dates earlier if travellers arrive before they board.</p>}
            </div>
          ))}
          <button type="button" onClick={() => onChange({ ranges: [...period.ranges, { from: '', to: '' }] })} className="inline-flex items-center gap-1 text-xs font-medium text-primary-700 hover:underline"><Plus className="h-3.5 w-3.5" />Add dates</button>
        </div>
        <div className="w-32">
          <Field label={`Guide, a night${otherCurrency ? '' : currency && ` (${currency})`}`}>
            <input value={otherCurrency ? '' : period.guide} inputMode="decimal" placeholder="Not given" onChange={e => onChange({ guide: e.target.value, guide_currency: '' })} className={`${INPUT} w-full`} />
          </Field>
          {otherCurrency && <p className="mt-1 text-xs text-amber-800">The sheet says {period.guide} {period.guide_currency}. A rate holds one currency, so enter it in {currency}.</p>}
          {!otherCurrency && period.guide && sheetAmount(period.guide) === null && <p className="mt-1 text-xs text-red-700">Not a number</p>}
        </div>
      </div>
      <Printed>{period.source}</Printed>
    </li>
  )
}

function LineCard({ line, sheet, showShip, nights, cabin, onCabin, onChange, onRemove }: {
  line: SheetLine; sheet: CruiseSheet; showShip: boolean; nights: number[]; cabin: string
  onCabin: (c: string) => void; onChange: (p: Partial<SheetLine>) => void; onRemove: () => void
}) {
  const [nightsTyped, setNightsTyped] = useState(line.nights.join(', '))
  const setPrice = (period: string, patch: Partial<SheetPrice>) => onChange({ prices: line.prices.map(p => (p.period === period ? { ...p, ...patch } : p)) })
  const missing = (v: string) => (v ? '' : 'border-red-400')
  return (
    <article className="rounded-lg border border-gray-200" aria-label={line.cabin}>
      <div className="rounded-t-lg bg-gray-50 p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-gray-900">{showShip && `${line.ship}: `}{line.cabin || 'Cabin without a name'}{line.passport === 'eu' ? ' · EU passports' : line.passport === 'non_eu' ? ' · Non-EU passports' : ''}</h3>
          <button type="button" onClick={onRemove} className="shrink-0 text-xs font-medium text-gray-500 hover:text-red-600">Leave out</button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Field label="Your cabin type"><VocabSelect kind="cruise_cabin" value={cabin} onChange={onCabin} placeholder="Choose" className={`${INPUT} w-full ${missing(cabin)}`} /></Field>
          <Field label="Prices are per">
            <select value={line.unit} onChange={e => onChange({ unit: e.target.value as SheetLine['unit'] })} className={`${INPUT} w-full ${missing(line.unit)}`}>
              <option value="">Choose</option><option value="per_person">Person sharing</option><option value="per_cabin">Whole cabin</option>
            </select>
          </Field>
          <Field label="For">
            <select value={line.time} onChange={e => onChange({ time: e.target.value as SheetLine['time'] })} className={`${INPUT} w-full ${missing(line.time)}`}>
              <option value="">Choose</option><option value="per_night">One night</option><option value="per_cruise">Whole cruise</option>
            </select>
          </Field>
          <Field label="Nights">
            <input value={nightsTyped} placeholder="All ticked" onChange={e => { setNightsTyped(e.target.value); onChange({ nights: readNights(e.target.value) }) }} className={`${INPUT} w-full`} />
          </Field>
        </div>
        <Printed>{line.basis_source}</Printed>
      </div>
      <ul className="divide-y divide-gray-100">
        {line.prices.map(p => {
          const period = sheet.periods.find(x => x.id === p.period)
          const dates = period?.ranges[0] ?? { from: '', to: '' }
          return (
            <li key={p.period} className="p-3">
              <p className="text-sm font-medium text-gray-800">{period && (periodName(period.label, dates).trim() !== '–' ? periodName(period.label, dates) : 'Dates missing')}{period && period.ranges.length > 1 && <span className="font-normal text-gray-500"> · {period.ranges.length} date ranges</span>}</p>
              <div className="mt-1.5 grid grid-cols-[1fr_1fr] gap-2 sm:grid-cols-[6rem_1fr_1fr]">
                <Field label="Double" className="col-span-2 sm:col-span-1"><input value={p.double} inputMode="decimal" onChange={e => setPrice(p.period, { double: e.target.value })} className={`${INPUT} w-full ${missing(p.double)}`} /></Field>
                <div className="col-span-2 sm:col-span-1">
                  <span className="mb-1 block text-xs font-medium text-gray-600">Single</span>
                  <div className="flex gap-1">
                    <input aria-label="Single" value={p.single_is === 'none' ? '' : p.single} disabled={p.single_is === 'none'} inputMode="decimal" onChange={e => setPrice(p.period, { single: e.target.value })} className={`${INPUT} w-20 ${p.single_is === 'none' ? '' : missing(p.single)}`} />
                    <select aria-label="The single figure is" value={p.single_is} onChange={e => setPrice(p.period, { single_is: e.target.value as SheetPrice['single_is'] })} className={`${INPUT} flex-1`}>
                      <option value="price">Full price</option><option value="supplement">Extra amount</option><option value="percent">Extra %</option><option value="none">No extra</option>
                    </select>
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="mb-1 block text-xs font-medium text-gray-600">Triple</span>
                  <div className="flex gap-1">
                    <input aria-label="Triple" value={p.triple} placeholder="None" inputMode="decimal" onChange={e => setPrice(p.period, { triple: e.target.value })} className={`${INPUT} w-20`} />
                    <select aria-label="The triple figure is" value={p.triple_is} onChange={e => setPrice(p.period, { triple_is: e.target.value as SheetPrice['triple_is'] })} className={`${INPUT} flex-1`}>
                      <option value="price">Full price</option><option value="reduction">Amount off</option><option value="percent">% off</option>
                    </select>
                  </div>
                </div>
              </div>
              <Sums price={p} line={line} nights={nights} />
              <Printed>{p.source}</Printed>
            </li>
          )
        })}
      </ul>
    </article>
  )
}

/** Per person per night, with the sum: once, or per length for a price that
 *  is for the whole cruise. */
function Sums({ price, line, nights }: { price: SheetPrice; line: SheetLine; nights: number[] }) {
  if (line.time === 'per_cruise' && !nights.length) return <p className="mt-2 text-xs text-amber-800">Tick the cruises above, or enter the nights, to split this price.</p>
  return (
    <div className="mt-2 space-y-1">
      {(line.time === 'per_cruise' ? nights : [nights[0] ?? null]).map(n => {
        const r = nightlyPrice(price, line, n)
        return (
          <div key={n ?? 0} className="text-xs">
            {r.ppd !== null && (
              <p className="text-gray-900">
                {line.time === 'per_cruise' && nights.length > 1 && `${n} nights: `}<span className="font-medium">{r.ppd} per person per night</span>
                {r.single !== null && ` · single extra ${r.single}`}{r.triple !== null && ` · triple saving ${r.triple}`}
              </p>
            )}
            {r.sums.length > 0 && <p className="text-gray-500">{r.sums.join(' · ')}</p>}
            {r.problems.map(p => <p key={p} className="text-red-700">{p}</p>)}
          </div>
        )
      })}
    </div>
  )
}
