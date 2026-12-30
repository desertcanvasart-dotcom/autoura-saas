'use client'

// ============================================
// A button that opens a short list of actions
// ============================================
// What the Quote Builder needs now and then waits here instead of standing on
// the screen all day: a day's own actions, the services a day does not have
// yet, and what can be done with the saved quote.

import { useRef, useState, type ReactNode } from 'react'
import { useDismissOnOutside } from '@/lib/use-dismiss-on-outside'

export interface MenuItem {
  label: string
  icon?: ReactNode
  hint?: string
  onClick?: () => void
  /** A page to open instead of an action. */
  href?: string
  off?: boolean
  red?: boolean
  /** A line above it: a different kind of action. */
  apart?: boolean
}

export default function MoreMenu({ label, items, children, className, up, align = 'right' }: {
  /** What the button is, for a screen reader and as its tooltip. */
  label: string
  items: MenuItem[]
  /** What the button shows. */
  children: ReactNode
  className: string
  /** Opens above the button: for one at the foot of a day or of the page. */
  up?: boolean
  align?: 'left' | 'right'
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismissOnOutside(open, ref, () => setOpen(false))
  if (items.length === 0) return null
  const line = (i: MenuItem) => `flex w-full items-start gap-2.5 px-3 py-2 text-left text-sm hover:bg-gray-50 disabled:opacity-50 ${i.red ? 'text-red-600' : 'text-gray-900'}`
  const inside = (i: MenuItem) => (
    <>
      {i.icon && <span className="mt-0.5 shrink-0" aria-hidden>{i.icon}</span>}
      <span>{i.label}{i.hint && <span className="block text-xs text-gray-500">{i.hint}</span>}</span>
    </>
  )
  return (
    <div ref={ref} className="relative" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}>
      <button type="button" onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label} className={className}>
        {children}
      </button>
      {open && (
        <div role="menu" className={`absolute z-30 w-64 max-w-[calc(100vw-2rem)] rounded-lg border border-gray-200 bg-white py-1 shadow-lg ${align === 'right' ? 'right-0' : 'left-0'} ${up ? 'bottom-full mb-1' : 'top-full mt-1'}`}>
          {items.map(i => (
            <div key={i.label} className={i.apart ? 'mt-1 border-t border-gray-100 pt-1' : undefined}>
              {i.href
                ? <a role="menuitem" href={i.href} className={line(i)}>{inside(i)}</a>
                : <button role="menuitem" type="button" disabled={i.off} onClick={() => { setOpen(false); i.onClick?.() }} className={line(i)}>{inside(i)}</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
