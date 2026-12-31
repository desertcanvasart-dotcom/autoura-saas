'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { showToast } from '@/app/contexts/ToastContext'
import { msg } from '@/lib/i18n/core'
import { parseWorkingHours, type WorkingHours } from '@/lib/sales/working-hours'

const DAYS = [msg('Sun'), msg('Mon'), msg('Tue'), msg('Wed'), msg('Thu'), msg('Fri'), msg('Sat')]

export default function WorkingHoursDialog({ hours, timeZone, onClose, onSaved }: { hours: WorkingHours; timeZone: string; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n()
  const [draft, setDraft] = useState(hours)
  const [saving, setSaving] = useState(false)
  const valid = parseWorkingHours(draft)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const save = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/sales-board/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) })
      const json = await res.json().catch(() => ({}))
      if (json.success) { showToast('success', t('Working hours saved')); onSaved() } else showToast('error', t(json.error || 'Could not save the working hours'))
    } catch {
      showToast('error', t('Could not save the working hours'))
    } finally {
      setSaving(false)
    }
  }

  const time = 'px-3 py-2 border border-gray-300 rounded-lg text-sm'
  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center pt-24 px-4 bg-black/40" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="working-hours" className="bg-white rounded-lg shadow-2xl w-full max-w-md p-5 space-y-4">
        <h2 id="working-hours" className="text-base font-semibold text-gray-900">{t('Working hours')}</h2>
        <p className="text-sm text-gray-600">{t('A card turns amber when a customer has waited 2 working hours for a reply, and red after 8.')}</p>
        <div role="group" aria-label={t('Working days')} className="flex flex-wrap gap-1.5">
          {DAYS.map((label, d) => {
            const on = draft.days.includes(d)
            return (
              <button key={d} type="button" aria-pressed={on} onClick={() => setDraft({ ...draft, days: on ? draft.days.filter(x => x !== d) : [...draft.days, d] })}
                className={`px-2.5 py-1.5 rounded-lg text-sm border ${on ? 'bg-primary-600 border-primary-600 text-white' : 'border-gray-300 text-gray-600'}`}>{t(label)}</button>
            )
          })}
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <input aria-label={t('From')} type="time" className={time} value={draft.start} onChange={e => setDraft({ ...draft, start: e.target.value })} />
          {t('to', undefined, 'hours')}
          <input aria-label={t('Until')} type="time" className={time} value={draft.end} onChange={e => setDraft({ ...draft, end: e.target.value })} />
        </div>
        <p className="text-sm text-gray-600">{t("In your company's time zone:")} <strong>{timeZone}</strong>. <Link href="/settings/company" className="text-primary-700 underline">{t('Change it')}</Link></p>
        {!valid && <p className="text-sm text-red-700">{t('Choose at least one day, and a start time before the end time.')}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-lg">{t('Cancel')}</button>
          <button type="button" disabled={!valid || saving} onClick={save} className="px-3 py-2 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700 disabled:opacity-50">{t('Save')}</button>
        </div>
      </div>
    </div>
  )
}
