'use client'

// The trip's commissions, in its Finance tab: what it earns (hotel,
// shopping, …) and what it owes (agents, partners), each with its status,
// and the net — the same rows the P&L counts (lib/trip-pnl.ts). Generate
// commissions (from the services) runs from here as well as from the ⋯ menu.

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Handshake, Loader2 } from 'lucide-react'
import { msg } from '@/lib/i18n/core'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface Commission {
  id: string
  description: string | null
  source_name: string | null
  category: string | null
  commission_type: string | null
  commission_amount: number | string | null
  currency: string | null
  status: string | null
}

const STATUS: Record<string, string> = {
  pending: 'bg-gray-100 text-gray-700',
  invoiced: 'bg-blue-50 text-blue-700',
  approved: 'bg-blue-50 text-blue-700',
  received: 'bg-green-50 text-green-700',
  paid: 'bg-green-50 text-green-700',
  disputed: 'bg-amber-50 text-amber-800',
  cancelled: 'bg-gray-100 text-gray-400 line-through',
}

/** The stored categories (lib/commission-generation) and states, in words. */
const LABELS: Record<string, string> = {
  hotel: msg('Hotel'), shopping: msg('Shopping'), restaurant: msg('Restaurant'), transport: msg('Transport'), cruise: msg('Cruise'),
  attraction: msg('Attraction'), optional_tour: msg('Optional tour'), activity: msg('Activity'), show: msg('Show'), spa: msg('Spa'),
  agent_referral: msg('Agent referral'), partner: msg('Partner'), other: msg('Other'),
  pending: msg('Pending'), invoiced: msg('Invoiced'), received: msg('Received'), paid: msg('Paid'), disputed: msg('Disputed'), cancelled: msg('Cancelled'),
}
const label = (s: string | null) => (s ? LABELS[s] ?? s.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase()) : '')

export default function TripCommissions({ itineraryId, currency, refreshSignal = 0, onGenerate, generating }: {
  itineraryId: string
  currency: string
  /** Bump to reload (after Generate commissions). */
  refreshSignal?: number
  onGenerate: () => void
  generating?: boolean
}) {
  const { t, money: screenMoney } = useI18n()
  const [rows, setRows] = useState<Commission[] | null>(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(() => {
    fetch(`/api/commissions?itineraryId=${encodeURIComponent(itineraryId)}`)
      .then(r => r.json())
      .then(json => {
        if (json?.success && Array.isArray(json.data)) { setRows(json.data); setFailed(false) }
        else setFailed(true)
      })
      .catch(() => setFailed(true))
  }, [itineraryId])

  useEffect(() => { load() }, [load, refreshSignal])

  const live = (rows ?? []).filter(r => (r.status ?? '').toLowerCase() !== 'cancelled')
  const sum = (type: string) => live
    .filter(r => (r.commission_type ?? '').toLowerCase() === type && (r.currency ?? currency) === currency)
    .reduce((n, r) => n + (Number(r.commission_amount) || 0), 0)
  const earned = sum('receivable')
  const owed = sum('payable')
  const otherCurrency = live.some(r => (r.currency ?? currency) !== currency)
  const money = (n: number, c = currency) => screenMoney(n, c)

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
      <div className="px-4 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-1.5"><Handshake className="w-4 h-4 text-gray-500" /> {t('Commissions')}</h3>
        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
          {live.length > 0 && (
            <>
              <span>{t('Earned')} <span className="font-semibold text-green-700">{money(earned)}</span></span>
              <span>{t('Owed')} <span className="font-semibold text-gray-900">{money(owed)}</span></span>
              <span>{t('Net')} <span className="font-semibold text-gray-900">{earned - owed >= 0 ? '+' : ''}{money(earned - owed)}</span></span>
            </>
          )}
          <button type="button" onClick={onGenerate} disabled={generating} className="text-primary-600 hover:underline disabled:opacity-50 flex items-center gap-1" title={t("Create the commission records from this trip's services")}>
            {generating && <Loader2 className="w-3.5 h-3.5 animate-spin" />} {t('Generate from services')}
          </button>
        </div>
      </div>
      <div className="p-4">
        {rows === null && !failed && <p className="text-xs text-gray-400">{t('Loading…')}</p>}
        {failed && <p className="text-xs text-gray-500">{t('Could not load the commissions.')}</p>}
        {rows && rows.length === 0 && <p className="text-sm text-gray-500">{t('No commissions on this trip yet.')}</p>}
        {rows && rows.length > 0 && (
          <ul className="divide-y divide-gray-100">
            {rows.map(r => {
              const payable = (r.commission_type ?? '').toLowerCase() === 'payable'
              const status = (r.status ?? 'pending').toLowerCase()
              return (
                <li key={r.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <p className="text-gray-900 truncate">{r.source_name || r.description || t(label(r.category)) || t('Commission')}</p>
                    <p className="text-xs text-gray-500">
                      {payable ? t('Owed') : t('Earned')}{r.category && <> · {t(label(r.category))}</>}
                      {r.description && r.source_name && <> · {r.description}</>}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS[status] ?? 'bg-gray-100 text-gray-700'}`}>{t(label(status), undefined, 'commission')}</span>
                    <span className={`font-medium whitespace-nowrap ${payable ? 'text-gray-900' : 'text-green-700'}`}>
                      {payable ? '−' : '+'}{money(Number(r.commission_amount) || 0, r.currency ?? currency)}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        {otherCurrency && <p className="mt-2 text-xs text-gray-500">{t('Commissions in another currency are listed but not in the totals; the P&L converts them.')}</p>}
        <Link href="/commissions" className="mt-3 inline-block text-xs text-primary-600 hover:underline">{t('All commissions')}</Link>
      </div>
    </div>
  )
}
