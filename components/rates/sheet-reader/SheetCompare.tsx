'use client'

// Step 3: what saving would do to each rate, date by date.

import type { ReactNode } from 'react'
import { msg } from '@/lib/i18n/core'
import { datesLabel } from '@/lib/rates/sheet-reader/cruise-sheet'
import { figuresOf, isAccepted, needsChoice, tooManyPeriods, type PlannedCore, type PlannedPeriod } from '@/lib/rates/sheet-reader/plan-core'
import { useSheetWords } from './useSheetWords'
import { Notice, PLAIN, Section } from './ui'

const BADGE: Record<string, [string, string]> = {
  new: [msg('New dates'), 'bg-green-100 text-green-800'],
  changed: [msg('New price'), 'bg-blue-100 text-blue-800'],
  same: [msg('Already saved'), 'bg-gray-100 text-gray-600'],
  overlap: [msg('Overlaps'), 'bg-amber-100 text-amber-900'],
  problem: [msg('Not ready'), 'bg-red-100 text-red-800'],
}

export function SheetCompare<R extends PlannedCore & { rate: unknown }>({ plan, empty, heading, choices, onChoices, today, locked }: {
  plan: R[]
  /** What to do above before there is anything to compare. */
  empty: string
  heading: (r: R) => { title: ReactNode; detail: string }
  choices: Record<string, boolean>
  onChoices: (c: Record<string, boolean>) => void
  today: string
  locked: boolean
}) {
  const { t, tn, words } = useSheetWords()
  const open = plan.filter(r => !r.blocked)
  const waiting = open.flatMap(r => r.periods.filter(p => needsChoice(p, choices)))
  const overlaps = open.flatMap(r => r.periods.filter(p => p.compared.status === 'overlap' && !p.offer.problems.length))
  const chooseAll = (use: boolean) => onChoices({ ...choices, ...Object.fromEntries(waiting.map(p => [p.key, use])) })

  return (
    <Section title={t('Compare with your rates')} hint={t('Only ticked dates are saved. Dates the sheet does not mention keep their price.')}>
      {plan.length === 0 && <p className="text-sm text-gray-600">{empty}</p>}
      {overlaps.length > 1 && waiting.length > 0 && (
        <div className="mb-3">
          <Notice tone="amber">
            <p>{tn(waiting.length, {
            one: '{count} price covers days you already have a price for, with different start or end dates. Until you choose, the saved price stays.',
            other: '{count} prices cover days you already have a price for, with different start or end dates. Until you choose, the saved price stays.',
          })}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" disabled={locked} onClick={() => chooseAll(true)} className={PLAIN}>{t('Use the sheet for all')}</button>
              <button type="button" disabled={locked} onClick={() => chooseAll(false)} className={PLAIN}>{t('Keep saved for all')}</button>
            </div>
          </Notice>
        </div>
      )}
      <div className="space-y-3">
        {plan.map(r => {
          const cap = tooManyPeriods(r, choices, today, words)
          const { title, detail } = heading(r)
          return (
            <article key={r.key} className="rounded-lg border border-gray-200">
              <header className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-t-lg bg-gray-50 px-3 py-2 text-sm">
                <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
                <span className="text-gray-600">{detail}</span>
                {!r.rate && <span className="rounded bg-green-100 px-1.5 py-0.5 text-xs font-medium text-green-800">{t('New rate')}</span>}
              </header>
              {(r.blocked || cap) && <div className="p-3 pb-0"><Notice tone="red">{r.blocked || cap}</Notice></div>}
              <ul className="divide-y divide-gray-100">
                {r.periods.map(p => <Period key={p.key} p={p} blocked={!!r.blocked || locked} past={!!p.offer.to && p.offer.to < today} accepted={!r.blocked && isAccepted(p, choices, today)} chosen={choices[p.key]} onChoose={v => onChoices({ ...choices, [p.key]: v })} />)}
              </ul>
            </article>
          )
        })}
      </div>
    </Section>
  )
}

function Period({ p, blocked, past, accepted, chosen, onChoose }: { p: PlannedPeriod; blocked: boolean; past: boolean; accepted: boolean; chosen: boolean | undefined; onChoose: (v: boolean) => void }) {
  const { t, words, datesText, amounts } = useSheetWords()
  const { offer, compared } = p
  const problem = offer.problems.length > 0
  const [text, colour] = BADGE[problem ? 'problem' : compared.status]
  const dates = offer.from && offer.to ? datesText(offer) : t('Dates missing')
  const tickable = !problem && compared.status !== 'same' && compared.status !== 'overlap'
  return (
    <li className="flex items-start gap-2.5 px-3 py-2.5">
      <input type="checkbox" aria-label={t('Save {dates}', { dates })} className={`mt-1 ${compared.status === 'overlap' || compared.status === 'same' || problem ? 'invisible' : ''}`} checked={accepted} disabled={blocked || !tickable} onChange={e => onChoose(e.target.checked)} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="font-medium text-gray-900">{dates}</span>
          {offer.name !== datesLabel(offer) && <span className="text-gray-500">{offer.name}</span>}
          <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${colour}`}>{t(text)}</span>
          {past && <span className="text-xs text-gray-500">{t('in the past')}</span>}
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5 text-sm tabular-nums text-gray-700">
          {figuresOf(p, words).map(f => (
            <span key={f.label}>{f.label} {f.before !== null && <><s className="text-gray-400"><span className="sr-only">{t('was')} </span>{amounts(f.before)}</s>{' → '}</>}<b className="font-semibold text-gray-900">{amounts(f.now)}</b></span>
          ))}
        </p>
        {offer.problems.map(x => <p key={x} className="mt-0.5 text-xs text-red-700">{x}</p>)}
        {!problem && compared.status !== 'same' && !offer.rates.guide_rate_eur && !(Number(compared.exact?.rates.guide_rate_eur) > 0) && <p className="mt-0.5 text-xs text-amber-800">{t('No guide price for these dates.')}</p>}
        {!problem && compared.status === 'overlap' && (
          <div className="mt-1.5 rounded-md bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
            {compared.overlaps.map(o => <p key={`${o.from}${o.to}`}>{t('Saved: {period}, {price} per person', { period: `${datesText(o)}${o.name && `, ${o.name}`}`, price: amounts(Number(o.rates.ppd_eur) || 0) })}{Number(o.rates.ppd_non_eur) > 0 && o.rates.ppd_non_eur !== o.rates.ppd_eur ? ` (${t('non-EU')} ${amounts(o.rates.ppd_non_eur)})` : ''}</p>)}
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <label className="inline-flex items-center gap-1.5"><input type="radio" name={p.key} disabled={blocked} checked={chosen === true} onChange={() => onChoose(true)} />{t('Use the sheet for {dates}', { dates })}</label>
              <label className="inline-flex items-center gap-1.5"><input type="radio" name={p.key} disabled={blocked} checked={chosen === false} onChange={() => onChoose(false)} />{t('Keep the saved price')}</label>
            </div>
          </div>
        )}
      </div>
    </li>
  )
}
