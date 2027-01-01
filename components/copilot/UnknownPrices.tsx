'use client'

import { AlertTriangle } from 'lucide-react'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { useI18n } from '@/components/i18n/LanguageProvider'

/** Without spaces, however the editor writes them. */
const tight = (s: string) => s.replace(/&nbsp;|\s/g, '')

/**
 * Amounts the AI wrote that are not in the rates it was given
 * (lib/copilot-unknown-prices). With `text`, the message as it stands now:
 * an amount the person has changed or removed is no longer named.
 */
export default function UnknownPrices({ prices, text, className = 'mb-2' }: { prices: unknown; text?: string; className?: string }) {
  const { tn } = useI18n()
  const list = (Array.isArray(prices) ? prices : []).filter((p): p is string => typeof p === 'string' && (text === undefined || tight(text).includes(tight(p))))
  if (!list.length) return null
  return (
    <div role="alert" className={`flex items-start gap-1.5 rounded border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs text-amber-900 ${className}`}>
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
      <span><SentenceWith
        text={tn(list.length, { one: 'Check before you send: {prices} is not in your approved rates.', other: 'Check before you send: {prices} are not in your approved rates.' })}
        parts={{ prices: <strong>{list.join(', ')}</strong> }} /></span>
    </div>
  )
}
