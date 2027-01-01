'use client'

import type { ReactNode } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'

// py-0: the app's own padding for selects would cut the text at this height.
export const INPUT = 'h-9 min-w-0 rounded-lg border border-gray-300 bg-white px-2.5 !py-0 text-sm focus:border-transparent focus:ring-2 focus:ring-primary-500 disabled:bg-gray-50'
export const PRIMARY = 'inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-primary-600 px-4 text-sm font-medium text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50'
export const PLAIN = 'inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50'

export function Section({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 lg:p-5">
      <h2 className="text-base font-semibold text-gray-900">{title}</h2>
      {hint && <p className="mt-0.5 text-sm text-gray-500">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1 block text-xs font-medium text-gray-600">{label}</span>
      {children}
    </label>
  )
}

/** The words on the sheet a value came from. */
export function Printed({ children }: { children: string }) {
  const { t } = useI18n()
  if (!children) return null
  return <p className="mt-1 break-words text-xs text-gray-500">{t('On the sheet: “{words}”', { words: children })}</p>
}

export function Notice({ tone, children }: { tone: 'amber' | 'red' | 'green'; children: ReactNode }) {
  const c = { amber: 'border-amber-200 bg-amber-50 text-amber-900', red: 'border-red-200 bg-red-50 text-red-800', green: 'border-green-200 bg-green-50 text-green-800' }[tone]
  return <div role={tone === 'red' ? 'alert' : 'status'} className={`rounded-lg border px-3 py-2 text-sm ${c}`}>{children}</div>
}
