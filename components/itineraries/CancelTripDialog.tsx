'use client'

// Cancel a trip from its itinerary page: a reason, and — when the trip has a
// booking — the booking cancelled with it (PUT /api/bookings/[id], managers
// and above; it records the cancellation date). The booking goes first, so a
// refused booking change leaves the itinerary as it was rather than half
// cancelled.
//
// The trip's open invoices follow it (lib/itineraries/cancel-invoices): an
// unpaid one is voided; one with payments asks each time — keep what was paid
// and write off the rest, or leave it open. Money already received is never
// refunded here: a refund is recorded on the invoice, as before. Invoices go
// last, after the trip is cancelled; one that fails is named, not hidden.

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useTripWords } from '@/components/itineraries/useTripWords'
import { openInvoicesOnCancel, type CancelInvoice } from '@/lib/itineraries/cancel-invoices'

export default function CancelTripDialog({ itineraryId, tripName, booking, paid, currency, onClose, onCancelled }: {
  itineraryId: string
  tripName: string
  booking: { id: string; booking_number: string } | null
  /** What the client has paid, to say so before cancelling. */
  paid: number | null
  currency: string
  onClose: () => void
  onCancelled: (reason: string | null, invoiceProblems: string[]) => void
}) {
  const { t, total } = useTripWords()
  const [reason, setReason] = useState('')
  const [withBooking, setWithBooking] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [invoices, setInvoices] = useState<CancelInvoice[] | null>(null)
  // Part-paid invoices: true = write off the balance, false = leave it open.
  const [writeOff, setWriteOff] = useState<Record<string, boolean>>({})

  useEffect(() => {
    fetch(`/api/invoices?itineraryId=${encodeURIComponent(itineraryId)}`)
      .then(r => r.json())
      .then(list => setInvoices(Array.isArray(list) ? openInvoicesOnCancel(list) : []))
      .catch(() => setInvoices([]))
  }, [itineraryId])

  const submit = async () => {
    setSaving(true)
    setError(null)
    const why = reason.trim() || null
    try {
      if (booking && withBooking) {
        const res = await fetch(`/api/bookings/${booking.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'cancelled', cancellation_reason: why }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || data.success === false) {
          throw new Error(res.status === 403
            ? t('Only a manager can cancel booking {number}. Nothing was changed.', { number: booking.booking_number })
            : t(data.error || t('Could not cancel booking {number}. Nothing was changed.', { number: booking.booking_number })))
        }
      }
      const res = await fetch(`/api/itineraries/${itineraryId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'cancelled', cancellation_reason: why }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw new Error(t(data.error || 'Could not cancel the itinerary'))

      const problems: string[] = []
      for (const inv of invoices ?? []) {
        if (inv.action === 'writeoff' && !writeOff[inv.id]) continue
        const r = inv.action === 'void'
          ? await fetch(`/api/invoices/${inv.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'cancelled' }) })
          : await fetch(`/api/invoices/${inv.id}/write-off`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: why }) })
        const d = await r.json().catch(() => ({}))
        if (!r.ok || d.success === false) problems.push(`${inv.invoice_number}: ${d.error ? t(d.error) : inv.action === 'void' ? t('could not be voided') : t('could not be written off')}`)
      }
      onCancelled(why, problems)
    } catch (e) {
      setError(e instanceof Error ? t(e.message) : t('Could not cancel the trip'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="cancel-trip-title">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 space-y-4">
        <div>
          <h2 id="cancel-trip-title" className="text-base font-semibold text-gray-900">{t('Cancel this trip?')}</h2>
          <p className="text-sm text-gray-600 mt-1">{t('{trip} will be marked cancelled. Its days, services and history stay as they are.', { trip: tripName })}</p>
        </div>

        <label className="block text-sm text-gray-700">
          {t('Reason')} <span className="text-gray-400">{t('(optional)')}</span>
          <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} className="mt-1 w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" placeholder={t('e.g. Client postponed to next year')} />
        </label>

        {booking && (
          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={withBooking} onChange={e => setWithBooking(e.target.checked)} className="mt-0.5" />
            <span>{t('Also cancel booking')} <span className="font-medium">{booking.booking_number}</span></span>
          </label>
        )}

        {invoices === null && <p className="text-xs text-gray-400">{t("Checking the trip's invoices…")}</p>}
        {invoices && invoices.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-900">{t('Invoices')}</p>
            {invoices.map(inv => (
              <div key={inv.id} className="text-sm text-gray-700 border border-gray-200 rounded-lg px-3 py-2">
                {inv.action === 'void' ? (
                  <p><span className="font-medium">{inv.invoice_number}</span> — {t('{amount} unpaid. It will be', { amount: total(inv.due, inv.currency) })} <span className="font-medium">{t('voided')}</span>{t('.')}</p>
                ) : (
                  <>
                    <p><span className="font-medium">{inv.invoice_number}</span> — {t('{paid} paid, {due} still due.', { paid: total(inv.paid, inv.currency), due: total(inv.due, inv.currency) })}</p>
                    <label className="mt-1.5 flex items-start gap-2">
                      <input type="radio" name={`wo-${inv.id}`} checked={!!writeOff[inv.id]} onChange={() => setWriteOff(w => ({ ...w, [inv.id]: true }))} className="mt-0.5" />
                      <span>{t('Keep what was paid, write off {amount}', { amount: total(inv.due, inv.currency) })}</span>
                    </label>
                    <label className="mt-1 flex items-start gap-2">
                      <input type="radio" name={`wo-${inv.id}`} checked={!writeOff[inv.id]} onChange={() => setWriteOff(w => ({ ...w, [inv.id]: false }))} className="mt-0.5" />
                      <span>{t('Leave it open (e.g. to refund by hand)')}</span>
                    </label>
                  </>
                )}
              </div>
            ))}
          </div>
        )}

        {paid != null && paid > 0.005 && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
            {t('{amount} has been paid on this trip. Cancelling does not refund it — record any refund on the invoice.', { amount: total(paid, currency) })}
          </p>
        )}

        {error && <p className="text-sm text-red-600">{t(error)}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className="px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 rounded-md">{t('Keep the trip')}</button>
          <button type="button" onClick={submit} disabled={saving || invoices === null} className="px-3 py-1.5 text-sm font-medium bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 flex items-center gap-1.5">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} {t('Cancel trip')}
          </button>
        </div>
      </div>
    </div>
  )
}
