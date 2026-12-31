'use client'

// ============================================
// The quote's web page on its staff page: seen? accepted? copy the link
// ============================================
// Reads /api/quotes/b2c/[id]/page-link. "Copy link" makes or reuses the live
// link and sends nothing — for a message typed by hand in the Inbox.
// "Link without price" is a second link (migration 501) for a B2B partner to
// show their own customers: the trip without the price, Accept, PDF or chat.

import { useCallback, useEffect, useState } from 'react'
import { Globe, Copy, Eye, CheckCircle2, XCircle, ExternalLink, EyeOff, CreditCard } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { useQuoteWords } from '@/components/quotes/useQuoteWords'
import { msg } from '@/lib/i18n/core'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { postQuoteSend } from '@/lib/quotes/send-quote-client'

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
  no_price?: boolean
}

export default function QuotePageLinkCard({ quoteId, refreshKey, onLink }: {
  quoteId: string
  /** Bump to reload (after a send). */
  refreshKey?: number
  /** The live link, for the Send dialog's "Preview the page". */
  onLink?: (url: string | null) => void
}) {
  const dialog = useConfirmDialog()
  const { t, tn, say } = useQuoteWords()
  const ago = (iso: string | null): string => {
    if (!iso) return ''
    const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
    if (mins < 1) return t('just now')
    if (mins < 60) return t('{n} min ago', { n: mins })
    const h = Math.round(mins / 60)
    if (h < 24) return t('{n} h ago', { n: h })
    const d = Math.round(h / 24)
    return d === 1 ? t('yesterday') : tn(d, { one: '{count} day ago', other: '{count} days ago' })
  }
  const seen = (l: PageLinkInfo) => l.view_count > 0
    ? tn(l.view_count, { one: 'Opened {count} time, last {when}', other: 'Opened {count} times, last {when}' }, { when: ago(l.last_viewed_at) })
    : t('Not opened yet')
  const [link, setLink] = useState<PageLinkInfo | null>(null)
  const [noPriceLink, setNoPriceLink] = useState<PageLinkInfo | null>(null)
  const [busy, setBusy] = useState(false)
  const [busyNoPrice, setBusyNoPrice] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/quotes/b2c/${quoteId}/page-link`)
      const data = await res.json()
      if (data.success) {
        setLink(data.link)
        setNoPriceLink(data.noPriceLink ?? null)
        onLink?.(data.link && !data.link.revoked ? data.link.url : null)
      }
    } catch { /* the card is extra; the page works without it */ }
  }, [quoteId, onLink])

  useEffect(() => { void load() }, [load, refreshKey])

  // The deposit link shown after Accept (migration 548): this customer's own,
  // else the company's general one.
  const [payLink, setPayLink] = useState('')
  const [savedPayLink, setSavedPayLink] = useState<string | null>(null)
  const [companyPayLink, setCompanyPayLink] = useState<string | null>(null)
  const [savingPay, setSavingPay] = useState(false)
  useEffect(() => {
    let live = true
    fetch(`/api/quotes/b2c/${quoteId}/deposit-link`).then(r => r.json()).then(d => {
      if (!live || !d.success) return
      setSavedPayLink(d.link ?? null)
      setPayLink(d.link ?? '')
      setCompanyPayLink(d.companyLink ?? null)
    }).catch(() => { /* the card works without it */ })
    return () => { live = false }
  }, [quoteId, refreshKey])

  const savePayLink = async () => {
    setSavingPay(true)
    try {
      const res = await fetch(`/api/quotes/b2c/${quoteId}/deposit-link`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ link: payLink }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(t(data.error || 'The link could not be saved'))
      setSavedPayLink(data.link ?? null)
      setPayLink(data.link ?? '')
      showToast('success', data.link
        ? t('Deposit link saved. They see it on the page as soon as they accept.')
        : t('Deposit link removed.'))
    } catch (e) {
      showToast('error', (e as Error).message)
    } finally {
      setSavingPay(false)
    }
  }

  const copy = async () => {
    setBusy(true)
    try {
      // Services with no price: ask, as sending does.
      const made = await postQuoteSend(`/api/quotes/b2c/${quoteId}/page-link`, message => dialog.confirm({ message }), {}, msg('Copy the link anyway?'), say)
      if (made.cancelled) return
      const { data } = made
      if (!made.response.ok || !data.success || !data.link) throw new Error(t(data.error || 'The link could not be made'))
      await navigator.clipboard.writeText(data.link.url).catch(() => {})
      setLink(data.link as unknown as PageLinkInfo)
      onLink?.(data.link.url)
      showToast('success', t('Quote page link copied. Paste it into your message.'))
    } catch (e) {
      showToast('error', (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const copyNoPrice = async () => {
    setBusyNoPrice(true)
    try {
      const res = await fetch(`/api/quotes/b2c/${quoteId}/page-link`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ noPrice: true }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(t(data.error || 'The link could not be made'))
      await navigator.clipboard.writeText(data.link.url).catch(() => {})
      setNoPriceLink(data.link)
      showToast('success', t('Link without price copied. It shows the trip only: no price, Accept, PDF or chat.'))
    } catch (e) {
      showToast('error', (e as Error).message)
    } finally {
      setBusyNoPrice(false)
    }
  }

  const noPriceLive = noPriceLink && !noPriceLink.revoked && new Date(noPriceLink.expires_at).getTime() > Date.now()
  const live = link && !link.revoked && new Date(link.expires_at).getTime() > Date.now()
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Globe className="h-4 w-4 text-gray-500" />{t('Quote web page')}</h3>
        {live && (
          <a href={link.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary-600 hover:underline">
            <ExternalLink className="h-3 w-3" />{t('Open')}
          </a>
        )}
      </div>
      <div className="mt-2 space-y-1 text-xs text-gray-600">
        {!link && <p>{t('Not sent as a web page yet.')}</p>}
        {link && link.accepted_at && (
          <p className="flex items-center gap-1 text-green-700"><CheckCircle2 className="h-3.5 w-3.5" />{t('Accepted by {name} {when}', { name: link.accepted_name ?? '', when: ago(link.accepted_at) })}</p>
        )}
        {link && link.declined_at && (
          <p className="flex items-start gap-1 text-amber-700"><XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{t('“Not for me” {when}', { when: ago(link.declined_at) })}{link.decline_reason ? `: “${link.decline_reason}”` : ''}</span>
          </p>
        )}
        {link && (
          <p className="flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" />
            {seen(link)}
          </p>
        )}
        {link && !live && <p className="text-gray-400">{t('This link no longer opens. Copy or send a new one.')}</p>}
      </div>
      <button onClick={copy} disabled={busy} className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
        <Copy className="h-3.5 w-3.5" />{busy ? t('Making the link…') : t('Copy link')}
      </button>

      <div className="mt-4 border-t border-gray-100 pt-3">
        <label htmlFor={`pay-link-${quoteId}`} className="flex items-center gap-1.5 text-xs font-semibold text-gray-800">
          <CreditCard className="h-3.5 w-3.5 text-gray-500" />{t('Deposit payment link')}
        </label>
        <p className="mt-1 text-xs text-gray-500">
          {t('Shown with “Pay the deposit” as soon as they accept on the page.')}
        </p>
        <div className="mt-1.5 flex gap-1.5">
          <input id={`pay-link-${quoteId}`} type="url" value={payLink} onChange={e => setPayLink(e.target.value)} placeholder="https://"
            className="min-w-0 flex-1 rounded-md border border-gray-300 px-2 py-1 text-sm" />
          <button onClick={savePayLink} disabled={savingPay || payLink.trim() === (savedPayLink ?? '')}
            className="rounded-md border border-gray-300 px-2.5 py-1 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
            {savingPay ? t('Saving…') : t('Save')}
          </button>
        </div>
        {!savedPayLink && (
          <p className={`mt-1 text-xs ${companyPayLink ? 'text-gray-500' : link?.accepted_at ? 'text-amber-700' : 'text-gray-500'}`}>
            {companyPayLink
              ? t('None for this customer: your general payment link is shown.')
              : link?.accepted_at
                ? t('They accepted and are waiting: add their link so they can pay.')
                : t('None yet: until you add one, the page says their link is coming.')}
          </p>
        )}
      </div>

      <div className="mt-4 border-t border-gray-100 pt-3">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-800"><EyeOff className="h-3.5 w-3.5 text-gray-500" />{t('Link without price')}</p>
          {noPriceLive && (
            <a href={noPriceLink.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary-600 hover:underline">
              <ExternalLink className="h-3 w-3" />{t('Open')}
            </a>
          )}
        </div>
        <p className="mt-1 text-xs text-gray-500">{t('For a partner to show their own customers: the trip and its days, with no price, Accept, PDF or chat.')}</p>
        {noPriceLink && (
          <p className="mt-1 flex items-center gap-1 text-xs text-gray-600">
            <Eye className="h-3.5 w-3.5" />
            {seen(noPriceLink)}
          </p>
        )}
        {noPriceLink && !noPriceLive && <p className="mt-1 text-xs text-gray-400">{t('This link no longer opens. Copy a new one.')}</p>}
        <button onClick={copyNoPrice} disabled={busyNoPrice} className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
          <Copy className="h-3.5 w-3.5" />{busyNoPrice ? t('Making the link…') : t('Copy link without price')}
        </button>
      </div>
    </div>
  )
}
