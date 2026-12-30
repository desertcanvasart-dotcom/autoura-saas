'use client'

// "Show hotel names on this trip" (docs/plans/HOTEL-CATEGORIES.md): in the
// send dialog and beside the itinerary's PDF download. Shows nothing for a
// company that has not switched categories on (Settings → Customer pages).

import { useEffect, useState } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface Status {
  settingOn: boolean
  showNames: boolean
  depositPaid: boolean
  hidden: boolean
  unknown: Array<{ dayNumber: number; names: string[] }>
}

export default function HotelNamesToggle({ itineraryId, onChange }: { itineraryId: string | null | undefined; onChange?: (hidden: boolean) => void }) {
  const { t } = useI18n()
  const [status, setStatus] = useState<Status | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!itineraryId) return
    let live = true
    fetch(`/api/itineraries/${itineraryId}/hotel-names`).then(r => r.json()).then(d => {
      if (!live || !d.success) return
      setStatus(d.data)
      onChange?.(d.data.hidden)
    }).catch(() => {})
    return () => { live = false }
    // onChange is a callback from the parent; reading once per trip is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itineraryId])

  if (!itineraryId || !status?.settingOn) return null

  if (status.depositPaid) {
    return <p className="text-xs text-gray-500">{t('Deposit paid: your customer sees the hotel and cruise names.')}</p>
  }

  const toggle = async (showNames: boolean) => {
    setSaving(true)
    setError(null)
    try {
      const r = await fetch(`/api/itineraries/${itineraryId}/hotel-names`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ showNames }),
      })
      const d = await r.json()
      if (!d.success) throw new Error(t(d.error || 'Could not save'))
      setStatus(s => s ? { ...s, showNames, hidden: !showNames } : s)
      onChange?.(!showNames)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Could not save'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-1.5 rounded-md border border-gray-200 bg-gray-50 px-3 py-2.5">
      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input type="checkbox" className="mt-0.5" checked={status.showNames} disabled={saving} onChange={e => toggle(e.target.checked)} />
        <span>{t('Show hotel names on this trip')}</span>
      </label>
      <p className="text-xs text-gray-500">
        {status.showNames
          ? t('Your customer sees the exact hotel and cruise names.')
          : t('Until the deposit is paid, your customer sees the category ("4-star hotel", "5-star Nile cruise"), not the name.')}
      </p>
      {status.hidden && status.unknown.length > 0 && (
        <div className="rounded border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs text-amber-800">
          <p className="font-medium">{t('Check the day text: these look like hotel or ship names that are not in your rates, so they would still show.')}</p>
          <ul className="mt-1 list-disc pl-4">
            {status.unknown.map(u => <li key={u.dayNumber}>{t('Day {n}', { n: u.dayNumber })}: {u.names.join(', ')}</li>)}
          </ul>
        </div>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
