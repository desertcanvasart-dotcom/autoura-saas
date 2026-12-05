'use client'

// ============================================
// The quote's web page on its staff page: seen? accepted? copy the link
// ============================================
// Reads /api/quotes/b2c/[id]/page-link. "Copy link" makes or reuses the live
// link and sends nothing — for a message typed by hand in the Inbox.

import { useCallback, useEffect, useState } from 'react'
import { Globe, Copy, Eye, CheckCircle2, XCircle, ExternalLink } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'

export interface PageLinkInfo {
  url: string
  created_at: string
  expires_at: string
  revoked: boolean
  view_count: number
  first_viewed_at: string | null
  last_viewed_at: string | null
  accepted_at: string | null
  accepted_name: string | null
  declined_at: string | null
  decline_reason: string | null
}

function ago(iso: string | null): string {
  if (!iso) return ''
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const h = Math.round(mins / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  return d === 1 ? 'yesterday' : `${d} days ago`
}

export default function QuotePageLinkCard({ quoteId, refreshKey, onLink }: {
  quoteId: string
  /** Bump to reload (after a send). */
  refreshKey?: number
  /** The live link, for the Send dialog's "Preview the page". */
  onLink?: (url: string | null) => void
}) {
  const [link, setLink] = useState<PageLinkInfo | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/quotes/b2c/${quoteId}/page-link`)
      const data = await res.json()
      if (data.success) {
        setLink(data.link)
        onLink?.(data.link && !data.link.revoked ? data.link.url : null)
      }
    } catch { /* the card is extra; the page works without it */ }
  }, [quoteId, onLink])

  useEffect(() => { void load() }, [load, refreshKey])

  const copy = async () => {
    setBusy(true)
    try {
      const res = await fetch(`/api/quotes/b2c/${quoteId}/page-link`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'The link could not be made')
      await navigator.clipboard.writeText(data.link.url).catch(() => {})
      setLink(data.link)
      onLink?.(data.link.url)
      showToast('success', 'Quote page link copied. Paste it into your message.')
    } catch (e) {
      showToast('error', (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const live = link && !link.revoked && new Date(link.expires_at).getTime() > Date.now()
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Globe className="h-4 w-4 text-gray-500" />Quote web page</h3>
        {live && (
          <a href={link.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary-600 hover:underline">
            <ExternalLink className="h-3 w-3" />Open
          </a>
        )}
      </div>
      <div className="mt-2 space-y-1 text-xs text-gray-600">
        {!link && <p>Not sent as a web page yet.</p>}
        {link && link.accepted_at && (
          <p className="flex items-center gap-1 text-green-700"><CheckCircle2 className="h-3.5 w-3.5" />Accepted by {link.accepted_name} {ago(link.accepted_at)}</p>
        )}
        {link && link.declined_at && (
          <p className="flex items-start gap-1 text-amber-700"><XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>“Not for me” {ago(link.declined_at)}{link.decline_reason ? `: “${link.decline_reason}”` : ''}</span>
          </p>
        )}
        {link && (
          <p className="flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" />
            {link.view_count > 0
              ? `Viewed ${link.view_count}× · last ${ago(link.last_viewed_at)}`
              : 'Not opened yet'}
          </p>
        )}
        {link && !live && <p className="text-gray-400">This link no longer opens. Copy or send a new one.</p>}
      </div>
      <button onClick={copy} disabled={busy} className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
        <Copy className="h-3.5 w-3.5" />{busy ? 'Making the link…' : 'Copy link'}
      </button>
    </div>
  )
}
