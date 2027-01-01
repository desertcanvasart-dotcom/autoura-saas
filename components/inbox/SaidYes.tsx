'use client'

// ============================================
// "They said yes" — the quote the customer accepted in the chat
// ============================================
// Owner, 2026-12-27: most customers say yes in the chat, not on the quote
// page. One press marks the quote accepted and makes its booking, by the same
// steps as Convert to Booking. A person says so, never the AI. When something
// stands in the way, nothing changes and the reason is shown.

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, ThumbsUp } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { postBooking } from '@/lib/bookings/post-booking'
import { formatMoney } from '@/lib/currency-totals'
import type { QuoteToBook } from '@/lib/sales/chat-request'
import { useI18n, type I18n } from '@/components/i18n/LanguageProvider'

const about = (q: QuoteToBook, { tn, money, language }: Pick<I18n, 'tn' | 'money' | 'language'>) => [
  language === 'en' ? formatMoney(q.total, q.currency) : money(q.total, q.currency),
  q.travellers ? tn(q.travellers, { one: '{count} traveller', other: '{count} travellers' }) : null,
  q.version,
].filter(Boolean).join(' · ')

export default function SaidYes({ quotes, onBooked }: { quotes: QuoteToBook[]; onBooked: () => void }) {
  const { t, tn, money, language } = useI18n()
  const router = useRouter()
  const dialog = useConfirmDialog()
  const [open, setOpen] = useState(false)
  // Several quotes: which one is theirs to say, so nothing is chosen for them.
  const [picked, setPicked] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const chosen = quotes.length === 1 ? quotes[0] : quotes.find(q => q.id === picked) ?? null

  const book = async () => {
    if (!chosen) return
    setOpen(false)
    setBusy(true)
    try {
      const answer = await postBooking({ quote_id: chosen.id, quote_type: 'b2c', said_yes: true }, dialog.confirm)
      if (!answer) return
      const { res, data } = answer
      if (!res.ok || !data.success) {
        showToast('error', t(data.error || 'The booking could not be made'))
        if (data.booking_id) onBooked()
        return
      }
      showToast('success', t('Booked as {number}', { number: data.data.booking_number }))
      onBooked()
      router.push(`/bookings/${data.data.id}`)
    } catch {
      showToast('error', t('The booking could not be made'))
    } finally { setBusy(false) }
  }

  return (
    <>
      <button type="button" disabled={busy} onClick={() => { setPicked(null); setOpen(true) }}
        className="inline-flex items-center gap-1 rounded-lg bg-primary-600 px-2 py-1 text-xs font-medium text-white hover:bg-primary-700 whitespace-nowrap disabled:opacity-50">
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden /> : <ThumbsUp className="w-3.5 h-3.5" aria-hidden />}
        {busy ? t('Booking…') : t('They said yes')}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="said-yes-title"
          onClick={e => { if (e.target === e.currentTarget) setOpen(false) }} onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}>
          <div className="max-h-full w-full max-w-md overflow-y-auto rounded-lg bg-white p-5 shadow-xl">
            <h2 id="said-yes-title" className="text-base font-semibold text-gray-900">{quotes.length > 1 ? t('Which quote did they say yes to?') : t('They said yes to this quote')}</h2>
            <div className="mt-3 space-y-2">
              {quotes.map(q => (
                <label key={q.id} className={`flex items-start gap-3 rounded-md border px-3 py-2.5 ${chosen?.id === q.id ? 'border-primary-500 bg-primary-50' : 'border-gray-200'} ${quotes.length > 1 ? 'cursor-pointer hover:bg-gray-50' : ''}`}>
                  {quotes.length > 1 && <input type="radio" name="said-yes" checked={chosen?.id === q.id} onChange={() => setPicked(q.id)} className="mt-1" />}
                  <span>
                    <span className="block text-sm font-medium text-gray-900">{q.number || t('Quote')}{q.accepted ? t(' (already accepted)') : ''}</span>
                    <span className="block text-xs text-gray-600">{about(q, { tn, money, language })}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-3 text-xs text-gray-600">{t('The quote is marked accepted and the booking is made at this price. Nothing is sent to the customer or to suppliers. Check that the hotels and guides are free.')}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" autoFocus onClick={() => setOpen(false)} className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">{t('Cancel')}</button>
              <button type="button" disabled={!chosen} onClick={() => { void book() }} className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50">{t('Make the booking')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
