'use client'

// Step 2: what was read, beside the original. Everything can be corrected;
// what the sheet does not say is asked, never assumed.

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { VocabSelect } from '@/components/vocabulary'
import { useDestinationCities } from '@/hooks/useDestinationCities'
import { sailingDaysLabel } from '@/lib/rates/cruise-sailing'
import type { CruiseSheet, OfferAnswers, SheetLine, SheetPeriod } from '@/lib/rates/sheet-reader/cruise-sheet'
import { cabinKey, ratesOfShip, sailingKey, sailingsFor, type Sailing, type SavedCruise, type ShipLink } from '@/lib/rates/sheet-reader/cruise-plan'
import { CheckFirst, OtherRules, PeriodRow, PriceRows, WholeSheet, missing } from './SheetParts'
import { useSheetWords } from './useSheetWords'
import { Field, INPUT, Notice, PLAIN, Printed, Section } from './ui'
import { useI18n } from '@/components/i18n/LanguageProvider'

const NEW = '__new__'

const readNights = (v: string) => [...new Set((v.match(/\d+/g) ?? []).map(Number).filter(n => n >= 1 && n <= 60))].sort((a, b) => a - b)

export function CruiseCheck({ sheet, onSheet, answers, onAnswers, links, onLink, onShip, cabins, onCabin, rates, otherShips }: {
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
  const { t } = useI18n()
  const ships = [...new Set(sheet.lines.map(l => l.ship))]
  const setPeriod = (id: string, patch: Partial<SheetPeriod>) => onSheet({ ...sheet, periods: sheet.periods.map(p => (p.id === id ? { ...p, ...patch } : p)) })
  const setLine = (i: number, patch: Partial<SheetLine>) => onSheet({ ...sheet, lines: sheet.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) })

  return (
    <div className="space-y-4">
      <CheckFirst unclear={sheet.unclear} periods={sheet.periods} />
      <WholeSheet sheet={sheet} answers={answers} onAnswers={onAnswers} />

      {ships.map(ship => links[ship] && (
        <ShipSection key={ship} ship={ship} sheet={sheet} link={links[ship]} rates={rates} otherShips={otherShips}
          onLink={l => onLink(ship, l)} onShip={name => onShip(ship, name)} />
      ))}

      <Section title={t('Dates')} hint={t('Both days are included.')}>
        <ul className="divide-y divide-gray-100">
          {sheet.periods.map((p, i) => <PeriodRow key={p.id} place="cruise" n={i + 1} period={p} currency={answers.currency} onChange={patch => setPeriod(p.id, patch)} />)}
        </ul>
      </Section>

      <Section title={t('Cabins and prices')} hint={t('Prices as printed. What will be saved, per person per night, is worked out under each one.')}>
        <div className="space-y-4">
          {sheet.lines.map((line, i) => (
            <LineCard key={i} line={line} sheet={sheet} showShip={ships.length > 1} nights={tickedNights(sheet, line, links[line.ship], rates)}
              cabin={cabins[cabinKey(line.ship, line.cabin)] ?? ''} onCabin={c => onCabin(cabinKey(line.ship, line.cabin), c)}
              onChange={patch => setLine(i, patch)} onRemove={() => onSheet({ ...sheet, lines: sheet.lines.filter((_, j) => j !== i) })} />
          ))}
        </div>
      </Section>

      <OtherRules notes={sheet.notes} />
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
  const { t, sailingText } = useSheetWords()
  const saved = [...new Set(rates.filter(r => r.is_active !== false).map(r => r.ship_name))].sort()
  const own = ratesOfShip(rates, link)
  const sailings = sailingsFor(sheet, ship, own, link.added)
  const [adding, setAdding] = useState(false)
  const elsewhere = link.isNew ? otherShips[link.name.trim().toLowerCase()] : undefined
  const toggle = (key: string) => onLink({ ...link, sailings: link.sailings.includes(key) ? link.sailings.filter(k => k !== key) : [...link.sailings, key] })

  return (
    <Section title={ship || t('The ship')}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('Ship in your rates')}>
          <select value={link.isNew ? NEW : link.name} onChange={e => (e.target.value === NEW ? onLink({ name: ship, isNew: true, sailings: [], added: [], tier: '' }) : onShip(e.target.value))} className={`${INPUT} w-full`}>
            <option value="">{t('Choose the ship')}</option>
            {saved.map(s => <option key={s}>{s}</option>)}
            <option value={NEW}>{t('Add as a new ship')}</option>
          </select>
        </Field>
        {link.isNew && <Field label={t('Name of the new ship')}><input value={link.name} maxLength={120} onChange={e => onLink({ ...link, name: e.target.value })} className={`${INPUT} w-full`} /></Field>}
        {(link.isNew || link.name) && (
          <Field label={link.isNew ? t('Tier') : t('Tier for any new rates')}>
            <VocabSelect kind="tier" value={link.tier} onChange={tier => onLink({ ...link, tier })} placeholder={t('Choose the tier')} className={`${INPUT} w-full`} />
          </Field>
        )}
      </div>
      {elsewhere && <div className="mt-3"><Notice tone="amber">{t('This ship already has rates under {supplier}. If it is the same ship, start again with that supplier.', { supplier: elsewhere })}</Notice></div>}
      {(link.isNew || link.name) && (
        <fieldset className="mt-4">
          <legend className="text-xs font-medium text-gray-600">{t('Which cruises are these prices for?')}</legend>
          <div className="mt-1 space-y-1">
            {sailings.map(s => (
              <label key={s.key} className="flex items-start gap-2 text-sm text-gray-800">
                <input type="checkbox" className="mt-0.5" checked={link.sailings.includes(s.key)} onChange={() => toggle(s.key)} />
                <span>{sailingText(s)}{s.days.length > 0 && <span className="text-gray-500"> · {sailingDaysLabel(s.days, t)}</span>}{!s.saved && <span className="ml-1.5 rounded bg-primary-50 px-1.5 py-0.5 text-xs font-medium text-primary-700">{t('Not in your rates yet')}</span>}</span>
              </label>
            ))}
            {sailings.length === 0 && <p className="text-sm text-gray-500">{t('The sheet names no cruises. Add the ones these prices are for.')}</p>}
          </div>
          {adding
            ? <AddSailing onCancel={() => setAdding(false)} onAdd={s => { setAdding(false); const known = sailings.some(x => x.key === s.key); onLink({ ...link, added: known ? link.added : [...link.added, s], sailings: [...new Set([...link.sailings, s.key])] }) }} />
            : <button type="button" onClick={() => setAdding(true)} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:underline"><Plus className="h-4 w-4" />{t('Add a cruise')}</button>}
        </fieldset>
      )}
    </Section>
  )
}

function AddSailing({ onAdd, onCancel }: { onAdd: (s: Sailing) => void; onCancel: () => void }) {
  const { t } = useI18n()
  const { cities } = useDestinationCities()
  const [nights, setNights] = useState(''), [embark, setEmbark] = useState(''), [disembark, setDisembark] = useState('')
  const n = readNights(nights)
  const city = (label: string, value: string, set: (v: string) => void) => (
    <Field label={label}><select value={value} onChange={e => set(e.target.value)} className={`${INPUT} w-full`}><option value="">{t('Choose')}</option>{cities.map(c => <option key={c}>{c}</option>)}</select></Field>
  )
  return (
    <div className="mt-2 flex flex-wrap items-end gap-2 rounded-lg bg-gray-50 p-3">
      <Field label={t('Nights')} className="w-20"><input value={nights} inputMode="numeric" onChange={e => setNights(e.target.value)} className={`${INPUT} w-full`} /></Field>
      {city(t('From'), embark, setEmbark)}{city(t('To', undefined, 'dates'), disembark, setDisembark)}
      <button type="button" disabled={n.length !== 1 || !embark || !disembark} className={PLAIN} onClick={() => onAdd({ key: sailingKey(n, embark, disembark), nights: n, embark, disembark, days: [], saved: false })}>{t('Add')}</button>
      <button type="button" onClick={onCancel} className="h-9 px-2 text-sm text-gray-600 hover:underline">{t('Cancel')}</button>
    </div>
  )
}

function LineCard({ line, sheet, showShip, nights, cabin, onCabin, onChange, onRemove }: {
  line: SheetLine; sheet: CruiseSheet; showShip: boolean; nights: number[]; cabin: string
  onCabin: (c: string) => void; onChange: (p: Partial<SheetLine>) => void; onRemove: () => void
}) {
  const { t } = useI18n()
  const [nightsTyped, setNightsTyped] = useState(line.nights.join(', '))
  return (
    <article className="rounded-lg border border-gray-200" aria-label={line.cabin}>
      <div className="rounded-t-lg bg-gray-50 p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-gray-900">{showShip && `${line.ship}: `}{line.cabin || t('Cabin without a name')}{line.passport === 'eu' ? t(' · EU passports') : line.passport === 'non_eu' ? t(' · Non-EU passports') : ''}</h3>
          <button type="button" onClick={onRemove} className="shrink-0 text-xs font-medium text-gray-500 hover:text-red-600">{t('Leave out')}</button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Field label={t('Your cabin type')}><VocabSelect kind="cruise_cabin" value={cabin} onChange={onCabin} placeholder={t('Choose')} className={`${INPUT} w-full ${missing(cabin)}`} /></Field>
          <Field label={t('Prices are per')}>
            <select value={line.unit} onChange={e => onChange({ unit: e.target.value as SheetLine['unit'] })} className={`${INPUT} w-full ${missing(line.unit)}`}>
              <option value="">{t('Choose')}</option><option value="per_person">{t('Person sharing')}</option><option value="per_cabin">{t('Whole cabin')}</option>
            </select>
          </Field>
          <Field label={t('For')}>
            <select value={line.time} onChange={e => onChange({ time: e.target.value as SheetLine['time'] })} className={`${INPUT} w-full ${missing(line.time)}`}>
              <option value="">{t('Choose')}</option><option value="per_night">{t('One night')}</option><option value="per_cruise">{t('Whole cruise')}</option>
            </select>
          </Field>
          <Field label={t('Nights')}>
            <input value={nightsTyped} placeholder={t('All ticked')} onChange={e => { setNightsTyped(e.target.value); onChange({ nights: readNights(e.target.value) }) }} className={`${INPUT} w-full`} />
          </Field>
        </div>
        <Printed>{line.basis_source}</Printed>
      </div>
      <PriceRows line={line} periods={sheet.periods} nights={nights} place="cruise" onChange={prices => onChange({ prices })} />
    </article>
  )
}
