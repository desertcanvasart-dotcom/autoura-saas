'use client'

import { useEffect } from 'react'

/**
 * Counts the view once the page has loaded in a real browser. Link previews
 * (WhatsApp, Gmail, Slack) fetch the page but run no scripts, so they never
 * mark a quote viewed. Best-effort: a failed count is never shown.
 */
export default function ViewPing({ token }: { token: string }) {
  useEffect(() => {
    const t = setTimeout(() => {
      fetch(`/api/q/${token}/view`, { method: 'POST', keepalive: true }).catch(() => {})
    }, 1500)
    return () => clearTimeout(t)
  }, [token])
  return null
}
