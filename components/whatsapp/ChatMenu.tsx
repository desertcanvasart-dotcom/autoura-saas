'use client'

// ============================================
// The ⋮ of a WhatsApp chat: what is needed now and then
// ============================================
// Pricing or planning from the whole chat, its history, block and delete.
// They were a row of buttons over every chat.

import { useRef, useState, type ReactNode } from 'react'
import { Ban, Calculator, History, Map, MoreVertical, Trash2 } from 'lucide-react'
import { useDismissOnOutside } from '@/lib/use-dismiss-on-outside'
import { useI18n } from '@/components/i18n/LanguageProvider'

const item = 'flex w-full items-start gap-2.5 px-3 py-2 text-left text-sm hover:bg-gray-50 disabled:opacity-50'

export default function ChatMenu({ onQuote, noQuote, historyOpen, onHistory, block, onDelete }: {
  onQuote: (mode: 'price' | 'plan') => void
  noQuote: boolean
  historyOpen: boolean
  onHistory: () => void
  /** For those who may block; without it there is no such line. */
  block?: { on: boolean; busy: boolean; toggle: () => void }
  onDelete: () => void
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismissOnOutside(open, ref, () => setOpen(false))
  const line = (icon: ReactNode, label: string, act: () => void, more: { hint?: string; off?: boolean; red?: boolean } = {}) => (
    <button role="menuitem" type="button" disabled={more.off} onClick={() => { setOpen(false); act() }} className={`${item} ${more.red ? 'text-red-600' : 'text-gray-900'}`}>
      <span className="mt-0.5 shrink-0" aria-hidden>{icon}</span>
      <span>{label}{more.hint && <span className="block text-xs text-gray-500">{more.hint}</span>}</span>
    </button>
  )
  return (
    <div ref={ref} className="relative" onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}>
      <button type="button" onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={t('More for this chat')} title={t('More')}
        className="rounded-lg p-2 text-gray-600 hover:bg-gray-100">
        <MoreVertical className="h-5 w-5" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-1 w-72 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
          {line(<Calculator className="h-4 w-4" />, t('Price from this chat'), () => onQuote('price'), { hint: t('Reads the days and photos into the Quote Builder'), off: noQuote })}
          {line(<Map className="h-4 w-4" />, t('Plan first'), () => onQuote('plan'), { hint: t('The days without a price, to agree with the customer'), off: noQuote })}
          <div className="my-1 border-t border-gray-100" />
          {line(<History className="h-4 w-4" />, historyOpen ? t('Hide history') : t('History'), onHistory)}
          {block && line(<Ban className="h-4 w-4" />, block.on ? t('Unblock number') : t('Block number'), block.toggle, { off: block.busy })}
          {line(<Trash2 className="h-4 w-4" />, t('Delete chat'), onDelete, { red: true })}
        </div>
      )}
    </div>
  )
}
