'use client'

import { useState } from 'react'
import { previewBeforeSend } from '@/lib/email/show-preview'
import { Mail } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'

// The same request (or a reminder) by email: sent at once through the
// company's sender, after the person has seen it — the line becomes Requested when it has
// gone. The supplier answers with the same one-tap link.

export default function RequestByEmail({
  bookingId,
  lineId,
  requested,
  onSent,
  notify,
  notice,
}: {
  bookingId: string
  lineId: string
  requested: boolean
  onSent: () => void
  notify: (type: 'success' | 'error' | 'info', message: string) => void
  /** 'cancelled': email the "no longer needed" note instead of a request. */
  notice?: 'cancelled'
}) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)

  const send = async () => {
    const url = `/api/bookings/${bookingId}/suppliers/${lineId}/request`
    const ask = notice ? { channel: 'email', notice } : { channel: 'email' }
    setBusy(true)
    try {
      if (!(await previewBeforeSend(url, ask))) return
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ask),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) { notify('error', t(data.error || 'Could not send the email')); return }
      notify('success', data.told ? t('Told by email ({to})', { to: data.emailed }) : data.reminded ? t('Reminder emailed to {to}', { to: data.emailed }) : t('Requested — emailed to {to}', { to: data.emailed }))
      onSent()
    } catch (e) {
      notify('error', t((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <button type="button" disabled={busy} onClick={send} className="inline-flex items-center gap-1 text-xs text-gray-700 hover:underline disabled:opacity-50">
      <Mail className="w-3.5 h-3.5" /> {busy ? t('Sending…') : notice ? t('Email it') : requested ? t('Remind by email') : t('Email it')}
    </button>
  )
}
