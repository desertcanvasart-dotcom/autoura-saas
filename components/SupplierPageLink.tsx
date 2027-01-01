'use client'

import { useEffect, useState } from 'react'
import { Link2, MessageCircle } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import DaysOffEditor from '@/components/DaysOffEditor'
import LoadError from '@/components/LoadError'
import { linkIn } from '@/lib/i18n/core'

// The supplier's own page (migration 449): one standing link listing every
// request and job from this agency. Send it from the office's own WhatsApp
// (D2), copy it, or switch it off (then send a new one).

export default function SupplierPageLink({ supplierId, canEdit }: { supplierId: string; canEdit: boolean }) {
  const { t, language, date } = useI18n()
  const [link, setLink] = useState<{ url: string | null; last_opened_at: string | null } | null>(null)
  const [signIn, setSignIn] = useState<{ ok: boolean; reason: string | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  // A failed read used to look like "no link sent yet" (audit SN-13).
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const url = `/api/suppliers/${supplierId}/portal-link`

  useEffect(() => {
    let live = true
    setLoadFailed(false)
    fetch(url).then(r => r.json()).then(d => {
      if (!live) return
      if (d.success) { setLink(d.data); setSignIn(d.sign_in ?? null) } else setLoadFailed(true)
    }).catch(() => { if (live) setLoadFailed(true) })
    return () => { live = false }
  }, [url, attempt])

  const send = async () => {
    setBusy(true); setNote(null)
    try {
      const res = await fetch(url, { method: 'POST' })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || !d.success) { setNote(t(d.error || 'Could not make the link')); return }
      setLink({ url: d.data.url, last_opened_at: d.data.last_opened_at })
      window.open(d.data.whatsapp_url, '_blank', 'noopener')
      if (d.data.phone_warning) setNote(t(d.data.phone_warning))
      else if (!d.data.phone) setNote(t('No WhatsApp number on this supplier — pick the chat in WhatsApp'))
    } finally { setBusy(false) }
  }

  const stop = async () => {
    if (!window.confirm(t('Switch this link off? The supplier’s page stops working until you send a new one.'))) return
    setBusy(true)
    try {
      const res = await fetch(url, { method: 'DELETE' })
      if (res.ok) { setLink(null); setNote(t('Link switched off')) }
    } finally { setBusy(false) }
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium text-gray-800 inline-flex items-center gap-1"><Link2 className="w-4 h-4" /> {t('Supplier’s page')}</span>
        <span className="text-xs text-gray-500">
          {link ? (link.last_opened_at ? t('Opened {day}', { day: language === 'en' ? new Date(link.last_opened_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : date(link.last_opened_at, { day: 'numeric', month: 'short' }) }) : t('Sent — not opened yet')) : t('Their requests and jobs on one link, no login')}
        </span>
        {canEdit && (
          <button type="button" disabled={busy} onClick={send} className="inline-flex items-center gap-1 text-xs font-medium text-green-700 hover:underline disabled:opacity-50">
            <MessageCircle className="w-3.5 h-3.5" /> {link ? t('Send again on WhatsApp') : t('Send on WhatsApp')}
          </button>
        )}
        {link?.url && (
          <button type="button" onClick={() => { void navigator.clipboard?.writeText(linkIn(link.url ?? '', language)); setNote(t('Link copied')) }} className="text-xs text-blue-700 hover:underline">{t('Copy link')}</button>
        )}
        {link && canEdit && (
          <button type="button" disabled={busy} onClick={stop} className="text-xs text-red-700 hover:underline disabled:opacity-50">{t('Switch off')}</button>
        )}
      </div>
      {loadFailed && <div className="mt-1"><LoadError compact what={t('the supplier’s page link')} onRetry={() => setAttempt(a => a + 1)} /></div>}
      {note && <p className="mt-1 text-xs text-gray-600">{note}</p>}
      {signIn && !signIn.ok && signIn.reason && <p className="mt-1 text-xs text-amber-700">{t(signIn.reason)}</p>}
      <details className="mt-2">
        <summary className="text-xs font-medium text-gray-700 cursor-pointer">{t('Days off')}</summary>
        <div className="mt-2"><DaysOffEditor url={`/api/suppliers/${supplierId}/days-off`} who="office" canEdit={canEdit} /></div>
      </details>
    </div>
  )
}
