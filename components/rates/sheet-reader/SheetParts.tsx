'use client'

// The parts of the checking step that cruises and hotels share.

import { Plus, X } from 'lucide-react'
import { PREFERRED_FIRST, SUPPORTED_CURRENCIES } from '@/lib/currency'
import { clashingRanges, nightlyPrice, periodName, sheetAmount, type CruiseSheet, type OfferAnswers, type Passport, type Place, type SheetLine, type SheetPeriod, type SheetPrice } from '@/lib/rates/sheet-reader/cruise-sheet'
import { msg } from '@/lib/i18n/core'
import { daysIn } from '@/lib/rates/sheet-reader/hotel-plan'
import { useSheetWords } from './useSheetWords'
import { Field, INPUT, Notice, Printed, Section } from './ui'
import { useI18n } from '@/components/i18n/LanguageProvider'

const CURRENCIES = [...PREFERRED_FIRST, ...SUPPORTED_CURRENCIES.filter(c => !PREFERRED_FIRST.includes(c))]
const PASSPORTS: Array<[Passport, string]> = [['all', msg('All passports')], ['eu', msg('EU passports only')], ['non_eu', msg('Non-EU passports only')]]
export const missing = (v: string) => (v ? '' : 'border-red-400')

/** What to look at twice. `periods`: by their nights. `dates`: seasons whose
 *  days do not add up, first because they stop the save. */
export function CheckFirst({ unclear, periods, dates = [] }: { unclear: string[]; periods: SheetPeriod[]; dates?: string[] }) {
  const { t, tn, locale } = useSheetWords()
  const clashes = clashingRanges(periods, locale)
  if (!unclear.length && !clashes.length && !dates.length) return null
  return (
    <Notice tone="amber">
      <p className="font-medium">{t('Check these against the original')}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {dates.map(d => <li key={d} className="font-medium">{d}</li>)}
        {clashes.map(c => (
          <li key={`${c.name}${c.dates}`}>
            {t('{period} shares days with {others}. Is a date wrong? On shared days the shorter period sets the price.', {
              period: c.name === c.dates ? c.dates : `${c.name}, ${c.dates}`,
              others: c.others.length > 2 ? tn(c.others.length, { one: '{count} other period', other: '{count} other periods' }) : c.others.join(` ${t('and')} `),
            })}
          </li>
        ))}
        {unclear.map((u, i) => <li key={i}>{u}</li>)}
      </ul>
    </Notice>
  )
}

/** Said once for the whole sheet: the currency and the passports. */
export function WholeSheet({ sheet, answers, onAnswers }: { sheet: Pick<CruiseSheet, 'currency_source' | 'passport_source'> & { lines: Array<Pick<SheetLine, 'passport'>> }; answers: OfferAnswers; onAnswers: (a: OfferAnswers) => void }) {
  const { t } = useI18n()
  const asksPassport = sheet.lines.some(l => l.passport !== 'eu' && l.passport !== 'non_eu')
  return (
    <Section title={t('The whole sheet')}>
      <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
        <div>
          <Field label={t('Currency')}>
            <select value={answers.currency} onChange={e => onAnswers({ ...answers, currency: e.target.value })} className={`${INPUT} w-full`}>
              <option value="">{t('Choose')}</option>
              {CURRENCIES.map(c => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Printed>{sheet.currency_source}</Printed>
        </div>
        {asksPassport && (
          <fieldset>
            <legend className="mb-1 text-xs font-medium text-gray-600">{t('Which passports are these prices for?')}</legend>
            <div className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1">
              {PASSPORTS.map(([v, label]) => (
                <label key={v} className="inline-flex items-center gap-1.5 text-sm text-gray-800">
                  <input type="radio" name="passport" checked={answers.passport === v} onChange={() => onAnswers({ ...answers, passport: v })} />{t(label)}
                </label>
              ))}
            </div>
            <Printed>{sheet.passport_source}</Printed>
            {answers.passport === 'eu' && <p className="mt-1 text-xs text-gray-600">{t('On new dates, other passports pay the EU price until you add theirs.')}</p>}
          </fieldset>
        )}
      </div>
    </Section>
  )
}

export function OtherRules({ notes }: { notes: string[] }) {
  const { t } = useI18n()
  if (!notes.length) return null
  return (
    <Section title={t('Other rules on the sheet')} hint={t('For you to read. These are not saved in the rates.')}>
      <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">{notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
    </Section>
  )
}

/** `departs`: for a hotel, whether the last day printed is the day of departure.
 *  `wrongDays`: the dates do not add up to the printed number of days. */
export function PeriodRow({ n, period, currency, place, departs, onDeparts, wrongDays, confirmed, onConfirmed, onChange }: {
  n: number; period: SheetPeriod; currency: string; place: Place; departs?: boolean; onDeparts?: (v: boolean) => void
  wrongDays?: string | null; confirmed?: boolean; onConfirmed?: (v: boolean) => void; onChange: (p: Partial<SheetPeriod>) => void
}) {
  const { t } = useI18n()
  const setRange = (i: number, patch: Partial<{ from: string; to: string }>) => onChange({ ranges: period.ranges.map((r, j) => (j === i ? { ...r, ...patch } : r)) })
  const otherCurrency = period.guide && period.guide_currency && currency && period.guide_currency !== currency
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start gap-3">
        <Field label={t('Name')} className="w-full sm:w-32"><input value={period.label} maxLength={80} placeholder={t('Period {n}', { n })} onChange={e => onChange({ label: e.target.value })} className={`${INPUT} w-full`} /></Field>
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-gray-600">{t('Dates')}</span>
          {period.ranges.map((r, i) => (
            <div key={i}>
              <div className="flex items-center gap-1.5">
                <input type="date" aria-label={t('From')} value={r.from} onChange={e => setRange(i, { from: e.target.value })} className={`${INPUT} w-[8.6rem] ${r.from ? '' : 'border-red-400'}`} />
                <span className="text-gray-400">–</span>
                <input type="date" aria-label={t('To', undefined, 'dates')} value={r.to} onChange={e => setRange(i, { to: e.target.value })} className={`${INPUT} w-[8.6rem] ${r.to && r.to >= r.from ? '' : 'border-red-400'}`} />
                {period.ranges.length > 1 && <button type="button" aria-label={t('Remove these dates')} onClick={() => onChange({ ranges: period.ranges.filter((_, j) => j !== i) })} className="p-1 text-gray-400 hover:text-red-600"><X className="h-4 w-4" /></button>}
              </div>
              {departs && daysIn(r) > 0 && <p className="mt-0.5 max-w-xs text-xs text-amber-800">{t('One stay only. Quotes look up the price by the trip’s first day, so start these dates earlier if the trip begins before this hotel.')}</p>}
              {place === 'cruise' && r.from && r.from === r.to && <p className="mt-0.5 max-w-xs text-xs text-amber-800">{t('One sailing only. Quotes look up the price by the trip’s first day, so start these dates earlier if travellers arrive before they board.')}</p>}
            </div>
          ))}
          <button type="button" onClick={() => onChange({ ranges: [...period.ranges, { from: '', to: '' }] })} className="inline-flex items-center gap-1 text-xs font-medium text-primary-700 hover:underline"><Plus className="h-3.5 w-3.5" />{t('Add dates')}</button>
          {onDeparts && <label className="flex items-center gap-1.5 text-xs text-gray-700"><input type="checkbox" checked={!!departs} onChange={e => onDeparts(e.target.checked)} />{t('The last day is the day of departure')}</label>}
          {wrongDays && (
            <div className={`max-w-xs text-xs ${confirmed ? 'text-gray-600' : 'text-red-700'}`}>
              <p>{wrongDays} {t('Is a range in the wrong season?')}</p>
              <label className="mt-1 flex items-center gap-1.5 text-gray-700"><input type="checkbox" checked={!!confirmed} onChange={e => onConfirmed?.(e.target.checked)} />{t('These dates are right')}</label>
            </div>
          )}
        </div>
        <div className="w-32">
          <Field label={`${t('Guide, a night')}${otherCurrency ? '' : currency && ` (${currency})`}`}>
            <input value={otherCurrency ? '' : period.guide} inputMode="decimal" placeholder={t('Not given')} onChange={e => onChange({ guide: e.target.value, guide_currency: '' })} className={`${INPUT} w-full`} />
          </Field>
          {otherCurrency && <p className="mt-1 text-xs text-amber-800">{t('The sheet says {amount}. A rate holds one currency, so enter it in {currency}.', { amount: `${period.guide} ${period.guide_currency}`, currency })}</p>}
          {!otherCurrency && period.guide && sheetAmount(period.guide) === null && <p className="mt-1 text-xs text-red-700">{t('Not a number')}</p>}
        </div>
      </div>
      <Printed>{period.source}</Printed>
    </li>
  )
}

/** One line's prices as printed, each with what it comes to. */
export function PriceRows({ line, periods, nights, place, onChange }: {
  line: Pick<SheetLine, 'unit' | 'time' | 'prices'>; periods: SheetPeriod[]; nights: number[]; place: Place; onChange: (prices: SheetPrice[]) => void
}) {
  const { t, tn, locale } = useSheetWords()
  const setPrice = (period: string, patch: Partial<SheetPrice>) => onChange(line.prices.map(p => (p.period === period ? { ...p, ...patch } : p)))
  return (
    <ul className="divide-y divide-gray-100">
      {line.prices.map(p => {
        const period = periods.find(x => x.id === p.period)
        const dates = period?.ranges[0] ?? { from: '', to: '' }
        return (
          <li key={p.period} className="p-3">
            <p className="text-sm font-medium text-gray-800">{period && (periodName(period.label, dates).trim() !== '–' ? periodName(period.label, dates, locale) : t('Dates missing'))}{period && period.ranges.length > 1 && <span className="font-normal text-gray-500"> · {tn(period.ranges.length, { one: '{count} date range', other: '{count} date ranges' })}</span>}</p>
            <div className="mt-1.5 grid grid-cols-[1fr_1fr] gap-2 sm:grid-cols-[6rem_1fr_1fr]">
              <Field label={t('Double')} className="col-span-2 sm:col-span-1"><input value={p.double} inputMode="decimal" onChange={e => setPrice(p.period, { double: e.target.value })} className={`${INPUT} w-full ${missing(p.double)}`} /></Field>
              <div className="col-span-2 sm:col-span-1">
                <span className="mb-1 block text-xs font-medium text-gray-600">{t('Single')}</span>
                <div className="flex gap-1">
                  <input aria-label={t('Single')} value={p.single_is === 'none' ? '' : p.single} disabled={p.single_is === 'none'} inputMode="decimal" onChange={e => setPrice(p.period, { single: e.target.value })} className={`${INPUT} w-20 ${p.single_is === 'none' ? '' : missing(p.single)}`} />
                  <select aria-label={t('The single figure is')} value={p.single_is} onChange={e => setPrice(p.period, { single_is: e.target.value as SheetPrice['single_is'] })} className={`${INPUT} flex-1`}>
                    <option value="price">{t('Full price')}</option><option value="supplement">{t('Extra amount')}</option><option value="percent">{t('Extra %')}</option><option value="none">{t('No extra')}</option>
                  </select>
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <span className="mb-1 block text-xs font-medium text-gray-600">{t('Triple')}</span>
                <div className="flex gap-1">
                  <input aria-label={t('Triple')} value={p.triple} placeholder={t('None')} inputMode="decimal" onChange={e => setPrice(p.period, { triple: e.target.value })} className={`${INPUT} w-20`} />
                  <select aria-label={t('The triple figure is')} value={p.triple_is} onChange={e => setPrice(p.period, { triple_is: e.target.value as SheetPrice['triple_is'] })} className={`${INPUT} flex-1`}>
                    <option value="price">{t('Full price')}</option><option value="reduction">{t('Amount off')}</option><option value="percent">{t('% off')}</option>
                  </select>
                </div>
              </div>
            </div>
            <Sums price={p} line={line} nights={nights} place={place} />
            <Printed>{p.source}</Printed>
          </li>
        )
      })}
    </ul>
  )
}

/** Per person per night, with the sum: once, or per length for a price that
 *  is for the whole cruise. */
function Sums({ price, line, nights, place }: { price: SheetPrice; line: Pick<SheetLine, 'unit' | 'time'>; nights: number[]; place: Place }) {
  const { t, tn, words, amounts } = useSheetWords()
  if (place === 'cruise' && line.time === 'per_cruise' && !nights.length) return <p className="mt-2 text-xs text-amber-800">{t('Tick the cruises above, or enter the nights, to split this price.')}</p>
  return (
    <div className="mt-2 space-y-1">
      {(line.time === 'per_cruise' && nights.length ? nights : [nights[0] ?? null]).map(n => {
        const r = nightlyPrice(price, line, n, place, words)
        return (
          <div key={n ?? 0} className="text-xs">
            {r.ppd !== null && (
              <p className="text-gray-900">
                {line.time === 'per_cruise' && nights.length > 1 && `${tn(n ?? 0, { one: '{count} night', other: '{count} nights' })}: `}<span className="font-medium">{t('{price} per person per night', { price: amounts(r.ppd) })}</span>
                {r.single !== null && ` · ${t('single extra {price}', { price: amounts(r.single) })}`}{r.triple !== null && ` · ${t('triple saving {price}', { price: amounts(r.triple) })}`}
              </p>
            )}
            {r.sums.length > 0 && <p className="text-gray-500">{amounts(r.sums.join(' · '))}</p>}
            {r.problems.map(p => <p key={p} className="text-red-700">{p}</p>)}
          </div>
        )
      })}
    </div>
  )
}
