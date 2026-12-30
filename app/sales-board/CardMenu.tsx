'use client'

// The menu of one card. Fixed to the window: the columns scroll and would cut it off.

import { useI18n } from '@/components/i18n/LanguageProvider'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

const WIDTH = 288
const GAP = 8

export default function CardMenu({ anchor, name, onClose, children }: { anchor: HTMLElement; name: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n()
  const box = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)

  // Under the button, kept inside the window however tall it grows.
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const place = () => {
      const r = anchor.getBoundingClientRect()
      setAt({
        left: Math.max(GAP, Math.min(r.right - WIDTH, window.innerWidth - WIDTH - GAP)),
        top: Math.max(GAP, Math.min(r.bottom + 4, window.innerHeight - el.offsetHeight - GAP)),
      })
    }
    place()
    const seen = new ResizeObserver(place)
    seen.observe(el)
    window.addEventListener('resize', place)
    return () => { seen.disconnect(); window.removeEventListener('resize', place) }
  }, [anchor])

  useEffect(() => {
    box.current?.querySelector('button')?.focus()
    const outside = (e: Event) => {
      const target = e.target as Node
      if (!box.current?.contains(target) && !anchor.contains(target)) onClose()
    }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { onClose(); anchor.focus() } }
    document.addEventListener('mousedown', outside)
    document.addEventListener('scroll', outside, true)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('scroll', outside, true)
      document.removeEventListener('keydown', key)
    }
  }, [anchor, onClose])

  return (
    <div ref={box} role="dialog" aria-label={t('Actions for {name}', { name })} style={{ width: WIDTH, left: at?.left ?? 0, top: at?.top ?? 0, visibility: at ? 'visible' : 'hidden' }}
      className="fixed z-[70] max-h-[calc(100vh-1rem)] overflow-y-auto p-3 bg-white border border-gray-200 rounded-lg shadow-xl">
      {children}
    </div>
  )
}
