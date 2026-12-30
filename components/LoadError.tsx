'use client'

import { AlertTriangle } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'

/**
 * A list that failed to load says so. It used to fall through to the empty
 * state ("No clients found — Add First Client"), which reads as data loss.
 */
export default function LoadError({ what, onRetry, compact = false }: { what: string; onRetry: () => void; compact?: boolean }) {
  const { t } = useI18n()
  // One line, for a panel inside a card (supplier page link, days off, …).
  if (compact) {
    return (
      <p role="alert" className="text-xs text-red-700">
        {t('Couldn’t load {what}.', { what })}{' '}
        <button type="button" onClick={onRetry} className="font-medium underline">{t('Try again')}</button>
      </p>
    )
  }
  return (
    <div role="alert" className="p-8 text-center">
      <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" aria-hidden="true" />
      <h3 className="text-base font-semibold text-gray-900 mb-1">{t('Couldn’t load {what}', { what })}</h3>
      <p className="text-sm text-gray-600 mb-4">{t('Nothing has been lost — this is a connection problem. Please try again.')}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center px-4 py-2 rounded-lg bg-[#263A29] text-white text-sm font-medium hover:bg-[#1D2B20]"
      >
        {t('Try again')}
      </button>
    </div>
  )
}
