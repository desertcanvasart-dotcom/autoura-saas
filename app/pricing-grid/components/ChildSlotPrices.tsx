'use client'

import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useGridWords } from '@/app/pricing-grid/useGridWords'
import type { GridConfig, SlotValue } from '../types'
import { childLines } from '../lib/calculator'
import { withChildAmount } from '../lib/children'
import type { ChildParty } from '@/lib/pricing/child-price'
import { useTenant } from '@/app/contexts/TenantContext'

/**
 * What one service costs each child, and a box to type another cost for this
 * quote. Costs, like the rates above them: the markup is added after.
 */
export default function ChildSlotPrices({ slot, label, config, party, onChange }: {
  slot: SlotValue
  label: string
  config: GridConfig
  party: ChildParty
  onChange: (value: SlotValue) => void
}) {
  const { t, childOf, money } = useGridWords()
  const [open, setOpen] = useState(false)
  const { tenant } = useTenant()
  const cost = (n: number) => money(n, (tenant as { rates_currency?: string | null } | null)?.rates_currency || 'EUR')
  const lines = childLines(slot, config, party)
  if (lines.length === 0) return null

  const totals = party.ages.map((_, i) => lines.reduce((sum, l) => sum + l.children[i].cost, 0))
  const typed = lines.some(l => l.children.some(c => c.typed))
  const setAmount = (itemIndex: number | null, child: number, amount: number | null) => {
    if (itemIndex === null) onChange({ ...slot, childAmounts: withChildAmount(slot.childAmounts, child, amount) })
    else onChange({ ...slot, selectedItems: slot.selectedItems.map((it, i) => (i === itemIndex ? { ...it, childAmounts: withChildAmount(it.childAmounts, child, amount) } : it)) })
  }

  return (
    <div className="px-5 sm:pl-[9.25rem] pb-2 text-xs text-gray-600">
      <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} aria-label={t('Child prices: {name}', { name: label })}
        className="inline-flex flex-wrap items-center gap-x-2 text-left hover:text-blue-700">
        {party.ages.map((_, i) => (
          <span key={i}>{childOf(party.ages, i)}: <strong className="font-semibold tabular-nums">{totals[i] === 0 ? t('Free') : cost(totals[i])}</strong></span>
        ))}
        {typed && <span className="text-amber-700">{t('typed')}</span>}
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>
      {open && (
        <div className="mt-1.5 space-y-2 max-w-md">
          {lines.map(l => (
            <div key={l.itemIndex ?? 'amount'}>
              <p className="text-gray-500">{t('{name}, adult {price}', { name: l.name ?? label, price: cost(l.adult) })}</p>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1.5">
                {l.children.map((c, i) => (
                  <label key={i} className="inline-flex items-center gap-1.5">
                    {childOf(party.ages, i)}
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      aria-label={`${l.name ?? label}, ${childOf(party.ages, i)}`}
                      value={c.typed ? c.cost : ''}
                      placeholder={l.byRules[i].cost.toFixed(2)}
                      onChange={e => setAmount(l.itemIndex, i, e.target.value === '' ? null : Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-24 h-8 px-2 text-right tabular-nums text-gray-900 placeholder:text-gray-400 border border-gray-300 rounded-md bg-white"
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}
          <p className="text-gray-400">{t('Cost per child, before markup. Empty = your child prices in Settings.')}</p>
        </div>
      )}
    </div>
  )
}
