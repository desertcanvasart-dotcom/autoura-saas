'use client'

import { useEffect } from 'react'

/** Counts the view once the page has loaded in a real browser (link previews run no scripts). */
export default function ViewPing({ token }: { token: string }) {
  useEffect(() => {
    const t = setTimeout(() => {
      fetch(`/api/p/${token}/view`, { method: 'POST', keepalive: true }).catch(() => {})
    }, 1500)
    return () => clearTimeout(t)
  }, [token])
  return null
}
