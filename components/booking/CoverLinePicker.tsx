'use client'

import { useState } from 'react'
import { Loader2, UserCheck } from 'lucide-react'
import { useBookingWords } from '@/components/booking/useBookingWords'
import { msg } from '@/lib/i18n/core'

// Who covers one service line: one of the agency's own people or cars
// (assigned at once, with a warning when they are booked elsewhere that day),
// or a supplier to request from — with what the line costs at that supplier,
// or no cost when they have no rate for this service (then type in what they
// agreed). Options come from /api/bookings/[id]/suppliers/[lineId]/cover.

interface OwnOption { resource_type: string; resource_id: string; name: string; detail: string | null; day_off?: boolean }
interface SupplierOption { supplier_id: string; name: string; cost: number | null; no_cost_reason: string | null; preferred?: boolean; day_off?: boolean; other?: boolean; network?: boolean }
interface Options { can_change: boolean; own: OwnOption[]; suppliers: SupplierOption[]; compares_rates: boolean; uses_network?: boolean }

const OWN_KIND: Record<string, string> = {
  vehicle: msg('Car'), driver: msg('Driver'), guide: msg('Guide'), airport_staff: msg('Airport staff'), hotel_staff: msg('Hotel staff'),
}

export default function CoverLinePicker({
  bookingId,
  lineId,
  currency,
  onSaved,
  notify,
}: {
  bookingId: string
  lineId: string
  currency: string
  onSaved: () => void
  notify: (type: 'success' | 'error' | 'info', message: string) => void
}) {
  const { t, amount } = useBookingWords()
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<Options | null>(null)
  const [choice, setChoice] = useState('')
  const [busy, setBusy] = useState(false)

  const url = `/api/bookings/${bookingId}/suppliers/${lineId}/cover`

  const toggle = async () => {
    if (open) { setOpen(false); return }
    setOpen(true)
    setChoice('')
    setOptions(null)
    const res = await fetch(url)
    const data = await res.json().catch(() => ({}))
    if (res.ok && data.success) setOptions(data.data)
    else { notify('error', t(data.error || 'Could not load who can cover this')); setOpen(false) }
  }

  const save = async () => {
    const [kind, a, b] = choice.split('|')
    if (!kind) return
    setBusy(true)
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(kind === 'own' ? { kind, resource_type: a, resource_id: b } : { kind, supplier_id: a }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) { notify('error', t(data.error || 'Could not save')); return }
      if (data.clashes?.length) {
        notify('info', t('Assigned — note: also booked on {trips} that day', { trips: data.clashes.map((c: { conflicting_itinerary: string }) => c.conflicting_itinerary).join(', ') }))
      } else if (data.no_cost_reason) {
        notify('info', t('Supplier set — no cost yet ({why}). Enter what they agreed.', { why: t(data.no_cost_reason) }))
      } else {
        notify('success', kind === 'own' ? t('Assigned') : t('Supplier set'))
      }
      setOpen(false)
      onSaved()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={toggle}
        className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"
      >
        <UserCheck className="w-3.5 h-3.5" /> {t('Who covers it')}
      </button>
      {open && (
        <div className="absolute z-20 mt-1 w-72 rounded-lg border border-gray-200 bg-white p-3 shadow-lg text-left">
          {!options ? (
            <p className="text-xs text-gray-500 flex items-center gap-1"><Loader2 className="w-3.5 h-3.5 animate-spin" /> {t('Loading…')}</p>
          ) : !options.can_change ? (
            <p className="text-xs text-gray-600">{t('Move the line back to “To arrange” first to change who covers it.')}</p>
          ) : options.own.length === 0 && options.suppliers.length === 0 ? (
            <p className="text-xs text-gray-600">
              {t('Nobody to offer: no own people or cars, and no supplier of this kind in your supplier book. Add one under Contacts → Suppliers.')}{options.uses_network ? <> <a href="/suppliers?tab=network" className="text-blue-700 underline">{t('Or find one in the network')}</a></> : null}
            </p>
          ) : (
            <>
              <select
                aria-label={t('Who covers this line')}
                value={choice}
                onChange={e => setChoice(e.target.value)}
                className="!text-xs !py-1.5"
              >
                <option value="">{t('Choose…')}</option>
                {options.own.length > 0 && (
                  <optgroup label={t('Assign directly (your team and cars)')}>
                    {options.own.map(o => (
                      <option key={`${o.resource_type}:${o.resource_id}`} value={`own|${o.resource_type}|${o.resource_id}`}>
                        {t(OWN_KIND[o.resource_type] ?? o.resource_type)}: {o.name}{o.detail ? ` · ${o.detail}` : ''}{o.day_off ? ` · ${t('day off')}` : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                {options.suppliers.some(s => !s.other && !s.network) && (
                  <optgroup label={t('Suppliers with a rate for this')}>
                    {options.suppliers.filter(s => !s.other && !s.network).map(s => (
                      <option key={s.supplier_id} value={`supplier|${s.supplier_id}`}>
                        {s.preferred ? '★ ' : ''}{s.name} — {s.cost !== null ? amount(s.cost, currency) : t('no rate')}{s.day_off ? ` · ${t('day off')}` : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                {options.suppliers.some(s => s.other && !s.network) && (
                  <optgroup label={t('Other suppliers of this kind (no rate — enter what they agree)')}>
                    {options.suppliers.filter(s => s.other && !s.network).map(s => (
                      <option key={s.supplier_id} value={`supplier|${s.supplier_id}`}>
                        {s.name}{s.day_off ? ` · ${t('day off')}` : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                {options.suppliers.some(s => s.network) && (
                  <optgroup label={t('Network suppliers (verified by Autoura — agree the price)')}>
                    {options.suppliers.filter(s => s.network).map(s => (
                      <option key={s.supplier_id} value={`supplier|${s.supplier_id}`}>
                        {s.name}{s.cost !== null ? ` — ${amount(s.cost, currency)}` : ''}{s.day_off ? ` · ${t('day off')}` : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              {options.uses_network && (
                <a href="/suppliers?tab=network" className="mt-2 block text-xs text-blue-700 hover:underline">{t('Find more in the network →')}</a>
              )}
              <div className="mt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setOpen(false)} className="px-2 py-1 text-xs text-gray-600">{t('Cancel')}</button>
                <button
                  type="button"
                  onClick={save}
                  disabled={!choice || busy}
                  className="px-2.5 py-1 text-xs font-medium rounded-md bg-primary-600 text-white disabled:opacity-50"
                >
                  {busy ? t('Saving…') : t('Save')}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
