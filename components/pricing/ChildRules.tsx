'use client'

// ============================================
// What children pay (Settings › Pricing defaults)
// ============================================
// Age groups and a share of the adult price for each type of service
// (lib/pricing/child-price). Null = the usual rules, shown filled in.

import { useId } from 'react'
import { Plus, X } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import {
  CHILD_AGE_MAX, CHILD_GROUPS_MAX, CHILD_TYPES, CHILD_TYPE_LABELS, DEFAULT_CHILD_RULES, adultFrom, childGroupName, cleanChildRules,
  sameChildRules, withChildShare, withGroupAdded, withGroupRemoved, type ChildRules, type ChildType,
} from '@/lib/pricing/child-price'

const years = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i)

export function ChildRulesInputs({ value, onChange, disabled = false }: {
  value: ChildRules | null
  onChange: (value: ChildRules | null) => void
  disabled?: boolean
}) {
  const { t, tn } = useI18n()
  const id = useId()
  // Rules saved with two fixed groups come through as age groups.
  const rules = cleanChildRules(value) ?? DEFAULT_CHILD_RULES
  const { groups } = rules
  const names = groups.map((_, i) => childGroupName(rules, i, { t, tn }))

  const box = (group: number, type: ChildType) => {
    const own = type === 'tickets' && groups[group].shares.tickets === undefined
    return (
      <span className="relative inline-block">
        <input
          type="number"
          inputMode="decimal"
          step="any"
          min={0}
          max={100}
          disabled={disabled}
          aria-label={`${t(CHILD_TYPE_LABELS[type])}, ${names[group]}`}
          value={groups[group].shares[type] ?? ''}
          placeholder={type === 'tickets' ? t('Ticket') : '100'}
          onChange={e => onChange(withChildShare(rules, group, type,
            e.target.value === '' ? null : Math.min(100, Math.max(0, parseFloat(e.target.value) || 0))))}
          className={`w-[4.75rem] h-9 pl-2 ${own ? 'pr-2' : 'pr-6'} text-right text-sm font-medium tabular-nums text-gray-900 placeholder:font-normal placeholder:text-gray-400 border border-gray-300 rounded-lg bg-white disabled:bg-gray-50 disabled:text-gray-400`}
        />
        {!own && <span className="absolute right-2 top-1/2 -translate-y-1/2 text-sm text-gray-500 pointer-events-none">%</span>}
      </span>
    )
  }

  return (
    <div>
      <ul className="space-y-2">
        {groups.map((g, i) => {
          const from = groups[i - 1]?.under ?? 0
          // Between the groups on each side; the oldest can go up to the last child age.
          const most = (groups[i + 1]?.under ?? CHILD_AGE_MAX + 2) - 1
          return (
            <li key={i} className="flex items-center gap-2 text-sm text-gray-700">
              <label htmlFor={`${id}-${i}`} className="w-20">{i === 0 ? t('Under', undefined, 'age') : t('{from} to', { from }, 'age')}</label>
              <select
                id={`${id}-${i}`}
                disabled={disabled}
                value={g.under}
                onChange={e => onChange({ groups: groups.map((x, j) => j === i ? { ...x, under: Number(e.target.value) } : x) })}
                className="h-9 !py-0 px-2 text-sm font-medium text-gray-900 border border-gray-300 rounded-lg bg-white disabled:bg-gray-50"
              >
                {years(from + 1, most).map(n => <option key={n} value={n}>{i === 0 ? n : n - 1}</option>)}
              </select>
              {!disabled && groups.length > 1 && (
                <button type="button" onClick={() => onChange(withGroupRemoved(rules, i))} aria-label={t('Remove the group {name}', { name: names[i] })}
                  className="p-1.5 rounded text-gray-500 hover:text-red-700 hover:bg-red-50">
                  <X className="h-4 w-4" aria-hidden />
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <div className="mt-3 mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-700">
        {!disabled && groups.length < CHILD_GROUPS_MAX && withGroupAdded(rules) !== rules && (
          <button type="button" onClick={() => onChange(withGroupAdded(rules))}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-gray-300 bg-white font-medium hover:bg-gray-50">
            <Plus className="h-4 w-4" aria-hidden /> {t('Add age group')}
          </button>
        )}
        <span>{t('Adult price from age {age}', { age: adultFrom(rules) })}</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs font-medium text-gray-500">
              <th scope="col" className="pb-1.5 text-left font-medium">{t('Share of the adult price')}</th>
              {names.map((name, i) => <th key={i} scope="col" className="pb-1.5 pl-2 w-[5.25rem] text-right font-medium whitespace-nowrap">{name}</th>)}
            </tr>
          </thead>
          <tbody>
            {CHILD_TYPES.map(type => (
              <tr key={type}>
                <th scope="row" className="py-1 pr-1 text-left font-normal text-gray-700">{t(CHILD_TYPE_LABELS[type])}</th>
                {groups.map((_, i) => <td key={i} className="py-1 pl-2 text-right">{box(i, type)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-gray-500">
        {t('0 is free. An empty box is the full adult price, except “Ticket”: the child discount saved on each entrance ticket.')}
      </p>
      {!disabled && !sameChildRules(rules, null) && (
        <button type="button" onClick={() => onChange(null)} className="mt-2 text-xs font-medium text-gray-600 underline">
          {t('Go back to the usual rules')}
        </button>
      )}
    </div>
  )
}
