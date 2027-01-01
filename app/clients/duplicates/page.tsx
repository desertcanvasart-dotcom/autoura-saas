'use client'

// ============================================
// DUPLICATE CLIENTS: two records of one person
// ============================================
// The app lists clients who share an email or a phone number. An owner or
// admin picks the record to keep, or says they are different people. Nothing
// is merged by itself, and every merge is listed below.

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Loader2, Merge } from 'lucide-react'
import LoadError from '@/components/LoadError'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { showToast } from '@/app/contexts/ToastContext'
import { useTenant } from '@/app/contexts/TenantContext'
import type { DuplicateClient, DuplicateGroup } from '@/lib/clients/duplicates'
import { useClientWords } from '@/components/clients/useClientWords'

interface Data {
  groups: DuplicateGroup[]
  more: number
  merges: Array<{ id: string; clientId: string; kept: string; removed: string; by: string; at: string }>
}

export default function DuplicateClientsPage() {
  const { t, person, date: day } = useClientWords()
  const { isAdmin, loading: tenantLoading } = useTenant()
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      const json = await (await fetch('/api/clients/duplicates', { cache: 'no-store' })).json()
      if (!json.success) throw new Error(json.error)
      setData(json.data)
    } catch { setFailed(true) }
  }, [])
  useEffect(() => { if (isAdmin) void load() }, [isAdmin, load])

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4">
          <Link href="/clients" className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700"><ArrowLeft className="w-3.5 h-3.5" aria-hidden />{t('Clients')}</Link>
          <h1 className="mt-1 text-2xl font-semibold text-gray-900 flex items-center gap-2"><Merge className="w-5 h-5 text-gray-400" aria-hidden />{t('Duplicate clients')}</h1>
          <p className="mt-1 text-sm text-gray-500 max-w-2xl">
            {t('Clients with the same email or phone number. Choose the record to keep: the chats, requests, quotes and bookings of the other one move to it.')}
          </p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 space-y-4">
        {!isAdmin ? (!tenantLoading && <p className="text-sm text-gray-600">{t('Only owners and admins can merge clients.')}</p>)
          : failed ? <LoadError what={t('the duplicate clients')} onRetry={load} />
            : !data ? <p role="status" className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin" aria-hidden />{t('Loading…')}</p> : (
              <>
                {data.groups.length === 0 && <p className="rounded-lg border border-gray-200 bg-white px-4 py-8 text-center text-sm text-gray-600">{t('No duplicates found.')}</p>}
                {data.groups.map(g => <Group key={g.clients.map(c => c.id).join()} group={g} onDone={load} />)}
                {data.more > 0 && <p className="text-sm text-gray-500">{t('{count} more will show when these are done.', { count: data.more })}</p>}
                {data.merges.length > 0 && (
                  <section className="rounded-lg border border-gray-200 bg-white">
                    <h2 className="px-4 py-3 text-sm font-semibold text-gray-900 border-b border-gray-100">{t('Merged before')}</h2>
                    <ul className="divide-y divide-gray-100">
                      {data.merges.map(m => (
                        <li key={m.id} className="px-4 py-2.5 text-sm text-gray-700 break-words">
                          {t('{name} was merged into', { name: person(m.removed) })} <Link href={`/clients/${m.clientId}`} className="text-primary-700 hover:underline">{person(m.kept)}</Link>
                          <span className="text-xs text-gray-500"> · {person(m.by)}, {day(m.at)}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}
      </div>
    </div>
  )
}

function Group({ group, onDone }: { group: DuplicateGroup; onDone: () => Promise<void> }) {
  const { t, tn, person, date: day, stage, bookingCount } = useClientWords()
  const { confirm } = useConfirmDialog()
  const [keep, setKeep] = useState(group.clients[0].id)
  const [busy, setBusy] = useState(false)
  const kept = group.clients.find(c => c.id === keep) ?? group.clients[0]
  const others = group.clients.filter(c => c.id !== kept.id)

  const send = async (body: object) => {
    const res = await fetch('/api/clients/duplicates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const json = await res.json().catch(() => ({}))
    if (!json.success) throw new Error(t(json.error || 'Could not save'))
  }
  const run = async (work: () => Promise<void>, done: string) => {
    setBusy(true)
    try { await work(); showToast('success', done) }
    catch (e) { showToast('error', e instanceof Error ? t(e.message) : t('Could not save')) }
    finally { await onDone(); setBusy(false) }
  }

  const merge = async (gone: DuplicateClient) => {
    const ok = await confirm({
      title: t('Merge these two records?'),
      message: t('Everything of "{gone}" ({goneContact}) moves to "{kept}" ({keptContact}), and the first record is removed. This cannot be undone.', {
        gone: person(gone.name), goneContact: gone.email || gone.phone || t('no contact'), kept: person(kept.name), keptContact: kept.email || kept.phone || t('no contact'),
      }),
      confirmText: t('Merge'), variant: 'warning',
    })
    if (ok) await run(() => send({ keep: kept.id, remove: gone.id }), t('Merged into {name}', { name: person(kept.name) }))
  }

  return (
    <section className="rounded-lg border border-gray-200 bg-white" aria-label={`${t(group.why)}: ${group.clients.map(c => person(c.name)).join(', ')}`}>
      <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-gray-900">{t(group.why)}</h2>
        <button type="button" disabled={busy} onClick={() => void run(() => send({ different: group.clients.map(c => c.id) }), t('Noted. They are not suggested again'))} className="text-sm text-gray-600 hover:text-gray-900 hover:underline disabled:opacity-50">
          {t('They are different people')}
        </button>
      </div>
      <ul className="divide-y divide-gray-100">
        {group.clients.map(c => (
          <li key={c.id} className="px-4 py-3 flex flex-wrap items-start gap-3">
            <label className="flex items-start gap-3 flex-1 min-w-[14rem] cursor-pointer">
              <input type="radio" name={`keep-${group.clients[0].id}`} checked={c.id === kept.id} disabled={busy} onChange={() => setKeep(c.id)} className="mt-1 accent-primary-600" />
              <span className="min-w-0 text-sm">
                <span className="font-medium text-gray-900 break-words">{person(c.name)}</span>
                {c.id === kept.id && <span className="ml-2 px-2 py-0.5 rounded-full bg-primary-50 text-xs font-medium text-primary-700 whitespace-nowrap">{t('Keep this one')}</span>}
                <span className="block text-gray-600 break-words">{[...new Set([c.email, c.phone, c.whatsapp].filter(Boolean))].join(' · ') || t('No email or phone')}</span>
                <span className="block text-xs text-gray-500">
                  {stage(c.status)} · {t('added {date}', { date: day(c.createdAt) })} · {[
                    bookingCount(c.bookings),
                    tn(c.quotes, { one: '{count} quote', other: '{count} quotes' }),
                    tn(c.chats, { one: '{count} chat', other: '{count} chats' }),
                  ].join(', ')}
                </span>
              </span>
            </label>
            <div className="flex items-center gap-3">
              <Link href={`/clients/${c.id}`} target="_blank" className="text-sm text-gray-600 hover:underline">{t('Open')}</Link>
              {c.id !== kept.id && (
                <button type="button" disabled={busy} onClick={() => void merge(c)} className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50">
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <Merge className="w-4 h-4" aria-hidden />}
                  {others.length > 1 ? t('Merge this one') : t('Merge')}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
