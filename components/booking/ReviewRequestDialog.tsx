'use client'

// Ask the customer for a review: read the message, change it, send it
// (lib/bookings/review-request.ts). WhatsApp goes through the inbox, which
// already knows when a typed message is allowed.

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface Draft { problem: string | null; email: string | null; chatId: string | null; noDeposit: boolean; message: { subject: string; body: string } | null }

const field = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white'
const button = 'inline-flex items-center px-3 py-2 rounded-lg text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50'

export default function ReviewRequestDialog({ bookingId, notify, onClose, onDone }: {
  bookingId: string
  notify: (type: 'success' | 'error', message: string) => void
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useI18n()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [failed, setFailed] = useState(false)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      const json = await (await fetch(`/api/bookings/${bookingId}/review-request`)).json()
      if (!json.success) throw new Error(json.error)
      setDraft(json.data)
      setSubject(json.data.message?.subject ?? '')
      setBody(json.data.message?.body ?? '')
    } catch { setFailed(true) }
  }, [bookingId])
  useEffect(() => { load() }, [load])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const post = async (payload: Record<string, unknown>) => {
    setSaving(true)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/review-request`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const json = await res.json().catch(() => ({}))
      if (json.success) { notify('success', json.to ? t('Review request sent to {to}', { to: json.to }) : t(json.message)); onDone() } else notify('error', t(json.error || 'Nothing was sent'))
    } catch {
      notify('error', t('No answer from the server. Check the booking before trying again.'))
    } finally {
      setSaving(false)
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(body)
      notify('success', t('Message copied'))
    } catch { notify('error', t('Could not copy. Select the text instead.')) }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto p-4 sm:pt-16 bg-black/40" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="review-title" className="w-full max-w-lg bg-white rounded-lg shadow-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h2 id="review-title" className="text-lg font-semibold text-gray-900">{t('Ask for a review')}</h2>
          <button type="button" autoFocus onClick={onClose} aria-label={t('Close')} className="p-1 text-gray-500 hover:text-gray-900"><X className="w-5 h-5" /></button>
        </div>

        {failed ? (
          <p className="text-sm text-red-700">{t('This could not be loaded.')} <button type="button" onClick={load} className="font-medium hover:underline">{t('Retry')}</button></p>
        ) : !draft ? (
          <p className="text-sm text-gray-500" role="status">{t('Loading…')}</p>
        ) : draft.problem || !draft.message ? (
          <p className="text-sm text-gray-700">{draft.problem && t(draft.problem)}{!draft.message && <> <Link href="/settings/customer-page" className="text-primary-700 hover:underline">{t('Open settings')}</Link></>}</p>
        ) : (
          <form className="space-y-3" onSubmit={e => { e.preventDefault(); post({ action: 'email', subject, body }) }}>
            {draft.noDeposit && <p className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">{t('No deposit is recorded for this booking. Check that the trip took place.')}</p>}
            <p className="text-sm text-gray-600">{draft.email ? <>{t('To')} <span className="text-gray-900">{draft.email}</span></> : t('No email address for this customer. Copy the message and send it another way.')}</p>
            {draft.email && <input aria-label={t('Subject')} required maxLength={200} className={field} value={subject} onChange={e => setSubject(e.target.value)} />}
            <textarea aria-label={t('Message')} required maxLength={5000} rows={13} className={field} value={body} onChange={e => setBody(e.target.value)} />
            {draft.email && <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-sm font-medium bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50">{saving ? t('Saving…') : t('Send email')}</button>}
            <div className="border-t border-gray-200 pt-3 space-y-2">
              <p className="text-sm text-gray-600">{t('By WhatsApp or another way: copy the message, send it, then mark it here.')}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={copy} className={button}>{t('Copy message')}</button>
                {draft.chatId && <Link href={`/inbox?channel=all&id=${draft.chatId}`} target="_blank" className={button}>{t('Open WhatsApp chat')}</Link>}
                <button type="button" disabled={saving} onClick={() => post({ action: 'mark' })} className={button}>{t('Mark as asked')}</button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
