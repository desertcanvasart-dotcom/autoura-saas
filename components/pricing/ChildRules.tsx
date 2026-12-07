'use client'

// ============================================
// What children pay (Settings › Pricing defaults)
// ============================================
// Two ages and a share of the adult price for each type of service
// (lib/pricing/child-price). Null = the usual rules, shown filled in.

import { useId } from 'react'
import {
  CHILD_AGE_MAX, CHILD_TYPES, CHILD_TYPE_LABELS, DEFAULT_CHILD_RULES, sameChildRules, withChildShare,
  type ChildRules, type ChildType,
} from '@/lib/pricing/child-price'

const years = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

export function ChildRulesInputs({ value, onChange, disabled = false }: {
  value: ChildRules | null
  onChange: (value: ChildRules | null) => void
  disabled?: boolean
}) {
  const id = useId()
  const rules = value ?? DEFAULT_CHILD_RULES
  const { youngUnder, adultFrom } = rules
  const last = adultFrom - 1
  const groups = [
    { key: 'young' as const, name: youngUnder === 0 ? 'No one' : `Under ${youngUnder}`, off: youngUnder === 0 },
    { key: 'child' as const, name: youngUnder === adultFrom ? 'No one' : youngUnder === last ? `${last}` : `${youngUnder} to ${last}`, off: youngUnder === adultFrom },
  ]
  const select = 'h-9 !py-0 px-2 text-sm font-medium text-gray-900 border border-gray-300 rounded-lg bg-white disabled:bg-gray-50'

  const box = (group: 'young' | 'child', groupName: string, off: boolean, type: ChildType) => {
    const own = group === 'child' && type === 'tickets'
    return (
      <span className="relative inline-block">
        <input
          type="number"
          inputMode="decimal"
          step="any"
          min={0}
          max={100}
          disabled={disabled || off}
          aria-label={`${CHILD_TYPE_LABELS[type]}, ${groupName}`}
          value={rules[group][type] ?? ''}
          placeholder={own ? 'Ticket' : '100'}
          onChange={e => onChange(withChildShare(rules, group, type,
            e.target.value === '' ? null : Math.min(100, Math.max(0, parseFloat(e.target.value) || 0))))}
          className={`w-[4.75rem] h-9 pl-2 ${own && rules.child.tickets === undefined ? 'pr-2' : 'pr-6'} text-right text-sm font-medium tabular-nums text-gray-900 placeholder:font-normal placeholder:text-gray-400 border border-gray-300 rounded-lg bg-white disabled:bg-gray-50 disabled:text-gray-400`}
        />
        {!(own && rules.child.tickets === undefined) && (
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-sm text-gray-500 pointer-events-none">%</span>
        )}
      </span>
    )
  }

  return (
    <div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 mb-4">
        <label htmlFor={`${id}-young`} className="flex items-center gap-2 text-sm text-gray-700">
          Small child: under
          <select id={`${id}-young`} disabled={disabled} value={youngUnder} className={select}
            onChange={e => { const n = Number(e.target.value); onChange({ ...rules, youngUnder: n, adultFrom: Math.max(n, adultFrom) }) }}>
            {years(0, CHILD_AGE_MAX + 1).map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label htmlFor={`${id}-adult`} className="flex items-center gap-2 text-sm text-gray-700">
          Adult price from
          <select id={`${id}-adult`} disabled={disabled} value={adultFrom} className={select}
            onChange={e => { const n = Number(e.target.value); onChange({ ...rules, adultFrom: n, youngUnder: Math.min(n, youngUnder) }) }}>
            {years(1, CHILD_AGE_MAX + 1).map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs font-medium text-gray-500">
            <th scope="col" className="pb-1.5 text-left font-medium">Share of the adult price</th>
            {groups.map(g => <th key={g.key} scope="col" className="pb-1.5 pl-2 w-[5.25rem] text-right font-medium">{g.name}</th>)}
          </tr>
        </thead>
        <tbody>
          {CHILD_TYPES.map(type => (
            <tr key={type}>
              <th scope="row" className="py-1 pr-1 text-left font-normal text-gray-700">{CHILD_TYPE_LABELS[type]}</th>
              {groups.map(g => <td key={g.key} className="py-1 pl-2 text-right">{box(g.key, g.name, g.off, type)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-gray-500">
        0 is free. An empty box is the full adult price, except “Ticket”: the child discount saved on each entrance ticket.
      </p>
      {!disabled && !sameChildRules(rules, null) && (
        <button type="button" onClick={() => onChange(null)} className="mt-2 text-xs font-medium text-gray-600 underline">
          Go back to the usual rules
        </button>
      )}
    </div>
  )
}
