'use client'

// What somebody should do something about today, with the names behind each
// figure one click away.

import { useI18n } from '@/components/i18n/LanguageProvider'
import { useState } from 'react'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'

export interface ToDo { key: string; text: string; people: Array<{ id: string; name: string; note: string; href: string }>; more: number }

export default function NeedsAttention({ items, loading, failed }: { items: ToDo[]; loading: boolean; failed: boolean }) {
  const { t } = useI18n()
  const [open, setOpen] = useState<string | null>(null)
  return (
    <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5" aria-labelledby="needs-attention">
      <h2 id="needs-attention" className="text-base font-semibold text-gray-900">{t('Needs attention')}</h2>
      {failed ? <p className="text-sm text-red-700 mt-2">{t('Part of this list could not be loaded, so it may be incomplete.')}</p>
        : loading ? <p className="text-sm text-gray-500 mt-2" role="status">{t('Loading…')}</p>
        : items.length === 0 && <p className="text-sm text-gray-500 mt-2">{t('Nobody is waiting.')}</p>}
      <ul className="mt-2 divide-y divide-gray-100">
        {items.map(i => (
          <li key={i.key}>
            <button type="button" aria-expanded={open === i.key} onClick={() => setOpen(o => (o === i.key ? null : i.key))}
              className="w-full flex items-center justify-between gap-3 py-2.5 text-left text-sm text-gray-900 group">
              <span>{i.text}</span>
              <span className="inline-flex items-center gap-1 shrink-0 text-primary-700 group-hover:underline">
                {open === i.key ? t('Hide') : t('See them')} <ChevronDown className={`w-4 h-4 transition-transform ${open === i.key ? 'rotate-180' : ''}`} aria-hidden />
              </span>
            </button>
            {open === i.key && (
              <div className="pb-3">
                <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3 max-h-72 overflow-y-auto">
                  {i.people.map(p => (
                    <li key={p.id} className="flex items-baseline justify-between gap-3 py-1.5 text-sm min-w-0">
                      <Link href={p.href} className="text-primary-700 hover:underline truncate">{p.name}</Link>
                      <span className="text-xs text-gray-500 whitespace-nowrap">{p.note}</span>
                    </li>
                  ))}
                </ul>
                {i.more > 0 && <p className="text-xs text-gray-500 mt-1">{t('and {count} more', { count: i.more })}</p>}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
