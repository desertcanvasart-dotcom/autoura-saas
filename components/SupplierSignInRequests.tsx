'use client'

import { useCallback, useEffect, useState } from 'react'
import { KeyRound } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import LoadError from '@/components/LoadError'

// Suppliers asking to sign in as one of this agency's suppliers (Phase 2B).
// An admin confirms it is them — or not (decision §9). Until confirmed, the
// supplier sees nothing of this agency.

interface Claim {
  id: string
  supplier_id: string
  supplier_name: string
  phone: string | null
  status: 'pending' | 'approved' | 'rejected'
  requested_at: string
  /** Where their sign-in code went: the addresses on YOUR record, and how many others. */
  code_sent_to?: { yours: string[]; others: number; whatsapp?: string } | null
}

/** "Code sent to a@b.com and 1 other address" — the others belong to records you can't see. */
function CodeSentTo({ sent }: { sent: Claim['code_sent_to'] }) {
  const { t, tn } = useI18n()
  if (!sent) return <span className="block text-xs text-gray-600">{t('We can’t tell which email their code went to.')}</span>
  // A WhatsApp code went to the supplier's own number: having the code proves they have that phone.
  if (sent.whatsapp) return <span className="block text-xs text-gray-600">{t('Code sent by WhatsApp to {number} — the number on your record.', { number: sent.whatsapp })}</span>
  const { yours, others } = sent
  const list = yours.join(', ')
  if (others === 0) {
    return <span className="block text-xs text-gray-600">{t('Code sent to {emails}. Only approve if you recognise this email.', { emails: list })}</span>
  }
  return (
    <span className="block text-xs text-red-700">
      {list
        ? tn(others, { one: 'Code sent to {emails} and {count} other address not on your record.', other: 'Code sent to {emails} and {count} other addresses not on your record.' }, { emails: list })
        : tn(others, { one: 'Code sent to {count} other address not on your record.', other: 'Code sent to {count} other addresses not on your record.' })}
      {' '}{t('Only approve if you recognise this email — another address got the code too, so check with the supplier first.')}
    </span>
  )
}

export function useClaims(query: string) {
  const [claims, setClaims] = useState<Claim[]>([])
  // A failed read used to look like "nobody is asking" (audit SN-13).
  const [loadFailed, setLoadFailed] = useState(false)
  const load = useCallback(async () => {
    const res = await fetch(`/api/supplier-claims?${query}`).catch(() => null)
    const d = res ? await res.json().catch(() => ({})) : {}
    const ok = !!res?.ok && d.success
    setLoadFailed(!ok)
    if (ok) setClaims(d.data)
  }, [query])
  useEffect(() => { void load() }, [load])
  return { claims, load, loadFailed }
}

export async function decideClaim(id: string, decision: 'approve' | 'reject'): Promise<string | null> {
  const res = await fetch(`/api/supplier-claims/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ decision }) })
  const d = await res.json().catch(() => ({}))
  return res.ok && d.success ? null : (d.error || msg('Could not save'))
}

/**
 * The waiting requests, with Confirm / Not them for admins. On Suppliers it
 * shows only when there are some; Settings › Supplier network passes
 * `emptyText` so an empty list says so.
 */
export default function SupplierSignInRequests({ isAdmin, emptyText }: { isAdmin: boolean; emptyText?: string }) {
  const { t, language, date } = useI18n()
  const { claims, load, loadFailed } = useClaims('status=pending')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (loadFailed && claims.length === 0) return <LoadError compact what={t('suppliers asking to sign in')} onRetry={() => { void load() }} />
  if (claims.length === 0) return emptyText ? <p className="text-sm text-gray-500">{emptyText}</p> : null

  const decide = async (id: string, decision: 'approve' | 'reject') => {
    setBusy(id); setError(null)
    const err = await decideClaim(id, decision)
    setBusy(null)
    if (err) setError(err); else void load()
  }

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
      <p className="font-medium text-amber-900 flex items-center gap-1.5"><KeyRound className="w-4 h-4" /> {t('Suppliers asking to sign in ({count})', { count: claims.length })}</p>
      <p className="text-xs text-amber-800 mt-0.5">{t('They used the phone number on your supplier record and the code sent by email. Confirm only if it is really them — they will then see your requests and jobs for them.')}</p>
      <ul className="mt-2 divide-y divide-amber-100">
        {claims.map(c => (
          <li key={c.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-gray-900"><b>{c.supplier_name}</b> <span className="text-gray-600">· {c.phone ?? t('phone hidden')} · {language === 'en' ? new Date(c.requested_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : date(c.requested_at, { day: 'numeric', month: 'short' })}</span>
              <CodeSentTo sent={c.code_sent_to} />
            </span>
            {isAdmin ? (
              <span className="flex gap-2">
                <button type="button" disabled={busy === c.id} onClick={() => decide(c.id, 'approve')} className="px-2.5 py-1 rounded-md bg-primary-600 text-white text-xs font-medium disabled:opacity-50">{t('Confirm it’s them')}</button>
                <button type="button" disabled={busy === c.id} onClick={() => decide(c.id, 'reject')} className="px-2.5 py-1 rounded-md border border-gray-300 bg-white text-gray-700 text-xs disabled:opacity-50">{t('Not them')}</button>
              </span>
            ) : <span className="text-xs text-gray-500">{t('An admin confirms these')}</span>}
          </li>
        ))}
      </ul>
      {error && <p className="mt-1 text-xs text-red-700">{t(error)}</p>}
    </div>
  )
}

/** On the supplier card: whether this supplier has a sign-in, and connect / disconnect for admins. */
export function SupplierSignInStatus({ supplierId, isAdmin }: { supplierId: string; isAdmin: boolean }) {
  const { t } = useI18n()
  const { claims, load, loadFailed } = useClaims(`supplier_id=${supplierId}`)
  const [error, setError] = useState<string | null>(null)
  if (loadFailed && claims.length === 0) return <div className="mt-2"><LoadError compact what={t('this supplier’s sign-in')} onRetry={() => { void load() }} /></div>
  if (claims.length === 0) return null
  const act = async (id: string, decision: 'approve' | 'reject') => {
    if (decision === 'reject' && !window.confirm(t('Disconnect this sign-in? They will stop seeing your bookings.'))) return
    setError(null)
    const err = await decideClaim(id, decision)
    if (err) setError(err); else void load()
  }
  const LABEL = { pending: msg('{phone} asks to sign in'), approved: msg('{phone} signed in — connected'), rejected: msg('{phone} not connected') } as const
  return (
    <div className="mt-2 space-y-1 text-xs">
      {claims.map(c => (
        <div key={c.id} className="flex flex-wrap items-center gap-2">
          <KeyRound className="w-3.5 h-3.5 text-gray-500" />
          <span className="text-gray-700">{t(LABEL[c.status], { phone: c.phone ?? t('A phone') })}</span>
          {isAdmin && c.status !== 'approved' && <button type="button" onClick={() => act(c.id, 'approve')} className="text-green-700 hover:underline">{c.status === 'pending' ? t('Confirm it’s them') : t('Connect')}</button>}
          {isAdmin && c.status !== 'rejected' && <button type="button" onClick={() => act(c.id, 'reject')} className="text-red-700 hover:underline">{c.status === 'pending' ? t('Not them') : t('Disconnect')}</button>}
        </div>
      ))}
      {error && <p className="text-red-700">{t(error)}</p>}
    </div>
  )
}
