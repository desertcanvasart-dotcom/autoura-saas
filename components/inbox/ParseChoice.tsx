'use client'

// ============================================
// Parse › Plan first / Price now
// ============================================
// docs/plans/TRIP-PLAN-FIRST.md, decision 2: Parse always asks. "Plan first"
// makes a trip plan (the days, no price) from the conversation; "Price now"
// opens the Quote Builder as before.

import { useRef, useState, type ReactNode } from 'react'
import { Calculator, Map } from 'lucide-react'
import { useDismissOnOutside } from '@/lib/use-dismiss-on-outside'
import { useI18n } from '@/components/i18n/LanguageProvider'

export type ParseMode = 'plan' | 'price'

export function ParseChoice({ onChoose, disabled, className, title, children, align = 'right' }: {
  onChoose: (mode: ParseMode) => void
  disabled?: boolean
  className: string
  title?: string
  children: ReactNode
  align?: 'left' | 'right'
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismissOnOutside(open, ref, () => setOpen(false))
  const pick = (mode: ParseMode) => { setOpen(false); onChoose(mode) }
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={e => { e.stopPropagation(); setOpen(o => !o) }} disabled={disabled} className={className} title={title}
        aria-haspopup="menu" aria-expanded={open}>
        {children}
      </button>
      {open && (
        <div role="menu" className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full mt-1 w-72 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-30`}>
          <button role="menuitem" type="button" onClick={() => pick('plan')} className="w-full text-left px-3 py-2 hover:bg-gray-50 flex gap-2.5">
            <Map className="w-4 h-4 mt-0.5 text-primary-600 shrink-0" />
            <span>
              <span className="block text-sm font-medium text-gray-900">{t('Plan first')}</span>
              <span className="block text-xs text-gray-500">{t('The days without a price. Agree them with the customer, then price.')}</span>
            </span>
          </button>
          <button role="menuitem" type="button" onClick={() => pick('price')} className="w-full text-left px-3 py-2 hover:bg-gray-50 flex gap-2.5">
            <Calculator className="w-4 h-4 mt-0.5 text-gray-600 shrink-0" />
            <span>
              <span className="block text-sm font-medium text-gray-900">{t('Price now')}</span>
              <span className="block text-xs text-gray-500">{t('Open the Quote Builder and price it, as before.')}</span>
            </span>
          </button>
        </div>
      )}
    </div>
  )
}
