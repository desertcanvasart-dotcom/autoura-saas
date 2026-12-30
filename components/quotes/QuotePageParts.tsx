// The pieces the B2C and B2B quote pages are made of, so they look the same.

import type { ReactNode } from 'react'

export const OUTLINE = 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
export const PRIMARY = 'bg-primary-600 text-white hover:bg-primary-700'
export const BUTTON = 'h-10 px-4 whitespace-nowrap shrink-0 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:border disabled:border-gray-200 disabled:bg-gray-50 disabled:text-gray-400'

export const Card = ({ title, actions, children }: { title: ReactNode; actions?: ReactNode; children: ReactNode }) => (
  <section className="rounded-lg border border-gray-200 bg-white p-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h2 className="text-base font-semibold text-gray-900">{title}</h2>
      {actions}
    </div>
    {children}
  </section>
)

export const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-xs text-gray-500">{label}</dt>
    <dd className="mt-0.5 break-words text-sm text-gray-900">{children}</dd>
  </div>
)

export const PriceLine = ({ label, amount, className = '' }: { label: ReactNode; amount: ReactNode; className?: string }) => (
  <div className={`flex items-baseline justify-between gap-4 py-2 text-sm text-gray-700 ${className}`}>
    <span>{label}</span>
    <span className="shrink-0 tabular-nums">{amount}</span>
  </div>
)
