'use client'

// ============================================
// Markup by type of service, on screen
// ============================================
// MarkupTypeInputs: one box per type; an empty box sells at the general markup
// (Settings › Pricing defaults), or for cruises at the hotels' percentage.
// MarkupControl: a quote's markup. One percentage is typed straight in the box.
// With types set, the box shows the overall markup and opens the list.

import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { useDismissOnOutside } from '@/lib/use-dismiss-on-outside'
import { MARKUP_MAX, MARKUP_TYPES, MARKUP_TYPE_LABELS, inheritedMarkup, withMarkupType, type MarkupByType } from '@/lib/pricing/markup'

const clampTo = (max: number, text: string) => Math.min(max, Math.max(0, parseFloat(text) || 0))

export function MarkupTypeInputs({ value, general, onChange, disabled = false }: {
  value: MarkupByType | null | undefined
  /** What an empty box sells at; shown in it. */
  general: number | null
  onChange: (value: MarkupByType | null) => void
  disabled?: boolean
}) {
  const { t } = useI18n()
  const id = useId()
  return (
    <div className="space-y-1.5">
      {MARKUP_TYPES.map(type => (
        <div key={type} className="flex items-center justify-between gap-3">
          <label htmlFor={`${id}-${type}`} className="text-sm text-gray-700">{t(MARKUP_TYPE_LABELS[type])}</label>
          <span className="relative shrink-0">
            <input
              id={`${id}-${type}`}
              type="number"
              inputMode="decimal"
              step="any"
              min={0}
              max={MARKUP_MAX}
              disabled={disabled}
              value={value?.[type] ?? ''}
              placeholder={general === null ? '' : String(inheritedMarkup(type, general, value))}
              onChange={e => onChange(withMarkupType(value, type, e.target.value === '' ? null : clampTo(MARKUP_MAX, e.target.value)))}
              className="w-24 h-9 pl-2 pr-7 text-right text-sm font-medium tabular-nums text-gray-900 placeholder:font-normal placeholder:text-gray-400 border border-gray-300 rounded-lg bg-white disabled:bg-gray-50"
            />
            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-gray-500 pointer-events-none">%</span>
          </span>
        </div>
      ))}
    </div>
  )
}

export function MarkupControl({ general, byType, overall, max = 100, onChange, inputClassName, inputStyle, align = 'right' }: {
  /** Null until it is known: the server then prices at the company's markup. */
  general: number | null
  byType: MarkupByType | null | undefined
  /** The overall markup on this quote's cost; null when nothing is priced yet. */
  overall: number | null
  /** The most that can be typed for the general markup. */
  max?: number
  onChange: (next: { general: number | null; byType: MarkupByType | null }) => void
  inputClassName?: string
  inputStyle?: React.CSSProperties
  align?: 'left' | 'right'
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const id = useId()
  useDismissOnOutside(open, root, () => setOpen(false))
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const setGeneral = (text: string) => onChange({ general: clampTo(max, text), byType: byType ?? null })
  const toggle = {
    type: 'button' as const,
    onClick: () => setOpen(v => !v),
    'aria-expanded': open,
    'aria-haspopup': 'dialog' as const,
  }

  return (
    <div className="relative flex items-center gap-1.5" ref={root}>
      {byType ? (
        <button
          {...toggle}
          title={t('This quote has its own markup for some types of service')}
          className="h-8 px-2.5 flex items-center gap-1 text-sm font-bold text-gray-900 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 whitespace-nowrap"
        >
          {overall === null ? t('By type') : t('{percent}% overall', { percent: overall })}
          <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      ) : (
        <>
          <input
            type="number"
            step="any"
            min={0}
            max={max}
            aria-label={t('Markup %')}
            value={general ?? ''}
            onChange={e => setGeneral(e.target.value)}
            style={inputStyle}
            className={inputClassName}
          />
          <button {...toggle} className="h-8 px-1.5 flex items-center gap-0.5 text-xs font-medium text-gray-600 rounded-lg hover:bg-gray-100 whitespace-nowrap">
            {t('By type')}
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </>
      )}

      {open && (
        <div
          role="dialog"
          aria-label={t('Markup by type of service')}
          // On a phone it sits at the bottom of the screen: the box can be anywhere across it.
          className={`fixed inset-x-4 bottom-4 sm:absolute sm:bottom-auto sm:top-full z-50 sm:mt-2 sm:w-80 max-h-[75vh] overflow-y-auto p-4 bg-white border border-gray-200 rounded-lg shadow-lg ${align === 'right' ? 'sm:left-auto sm:right-0' : 'sm:left-0 sm:right-auto'}`}
        >
          <p className="text-sm font-semibold text-gray-900">{t('Markup for this quote')}</p>
          <p className="mt-0.5 mb-3 text-xs text-gray-500">{t('An empty box uses the general markup.')}</p>
          <div className="flex items-center justify-between gap-3 pb-2.5 mb-2.5 border-b border-gray-100">
            <label htmlFor={`${id}-general`} className="text-sm font-medium text-gray-900">{t('General markup')}</label>
            <span className="relative shrink-0">
              <input
                id={`${id}-general`}
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                max={max}
                value={general ?? ''}
                onChange={e => setGeneral(e.target.value)}
                className="w-24 h-9 pl-2 pr-7 text-right text-sm font-medium tabular-nums text-gray-900 border border-gray-300 rounded-lg bg-white"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-gray-500 pointer-events-none">%</span>
            </span>
          </div>
          <MarkupTypeInputs value={byType} general={general} onChange={next => onChange({ general, byType: next })} />
          <div className="mt-3 flex items-center justify-between">
            <button
              type="button"
              disabled={!byType}
              onClick={() => onChange({ general, byType: null })}
              className="text-xs font-medium text-gray-600 underline disabled:opacity-40 disabled:no-underline"
            >
              {t('Use one markup for everything')}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="h-8 px-3 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700">
              {t('Done')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
