'use client'

// A trip re-priced after its invoice was raised: says so, with the figures,
// and brings the invoice to the trip's price on one press
// (lib/invoices/trip-price, /api/itineraries/[id]/invoice-price).
// On the trip's page and on the invoice's own page.

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { formatMoney } from '@/lib/currency-totals'

interface Mismatch {
  currency: string
  tripTotal: number
  invoiced: number
  difference: number
  invoiceId: string
  invoiceNumber: string
  invoiceStatus: string
  currentTotal: number
  newTotal: number
  amountPaid: number
  problem: string | null
  canUpdate: boolean
}

export default function TripPriceNotice({ itineraryId, onlyInvoiceId, refreshKey, readOnly = false, compact = false, onUpdated }: {
  itineraryId: string
  /** On an invoice's page: shown only when this is the invoice that takes the change. */
  onlyInvoiceId?: string
  /** Changes when the trip's price, invoices or payments may have changed. */
  refreshKey?: unknown
  /** Viewers see the warning without the button. */
  readOnly?: boolean
  /** The narrow side panel: text and button stacked. */
  compact?: boolean
  onUpdated?: () => void
}) {
  const [m, setM] = useState<Mismatch | null>(null)
  const [busy, setBusy] = useState(false)
  const [again, setAgain] = useState(0)

  useEffect(() => {
    let live = true
    fetch(`/api/itineraries/${itineraryId}/invoice-price`)
      .then(r => r.json())
      .then(j => { if (live) setM(j?.success ? (j.mismatch as Mismatch | null) : null) })
      // No answer, no warning: the page works as it did.
      .catch(() => { if (live) setM(null) })
    return () => { live = false }
  }, [itineraryId, refreshKey, again])

  if (!m || (onlyInvoiceId && m.invoiceId !== onlyInvoiceId)) return null

  const money = (n: number) => formatMoney(n, m.currency)
  const up = m.difference > 0

  const update = async () => {
    setBusy(true)
    try {
      const res = await fetch(`/api/itineraries/${itineraryId}/invoice-price`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoice_id: m.invoiceId, new_total: m.newTotal }),
      })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.success) {
        showToast('error', j?.error || 'Could not update the invoice')
        setAgain(n => n + 1)
        return
      }
      showToast('success', `${m.invoiceNumber} is now ${money(m.newTotal)} (was ${money(m.currentTotal)}).${j.wasSent ? ' Send it to the customer again.' : ''}`)
      setM(null)
      onUpdated?.()
    } catch {
      showToast('error', 'Could not update the invoice')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div role="alert" className={`border border-amber-300 bg-amber-50 rounded-lg text-sm text-amber-900 ${compact ? 'p-3 space-y-2' : 'p-4 flex flex-wrap items-start gap-3'}`}>
      <AlertTriangle className={`w-4 h-4 text-amber-600 shrink-0 ${compact ? '' : 'mt-0.5'}`} />
      <div className="flex-1 min-w-0 space-y-1">
        <p className="font-medium">The invoice does not match the trip&apos;s price</p>
        <p>
          The trip is now {money(m.tripTotal)}; its invoices bill {money(m.invoiced)} for it, {money(Math.abs(m.difference))} {up ? 'less' : 'more'}.
        </p>
        {m.problem ? (
          <p>{m.problem}</p>
        ) : (
          <p>
            Updating brings {onlyInvoiceId ? 'this invoice' : <Link href={`/invoices/${m.invoiceId}`} className="underline">{m.invoiceNumber}</Link>} from {money(m.currentTotal)} to {money(m.newTotal)}.
            {m.amountPaid > 0 ? ` The ${money(m.amountPaid)} already paid stays on it.` : ''}
          </p>
        )}
      </div>
      {m.canUpdate && !readOnly && (
        <button onClick={update} disabled={busy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 disabled:opacity-50 shrink-0">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Update the invoice
        </button>
      )}
    </div>
  )
}
