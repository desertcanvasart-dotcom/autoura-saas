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
import { clientStageLabel } from '@/lib/client-stage'
import type { DuplicateClient, DuplicateGroup } from '@/lib/clients/duplicates'

interface Data {
  groups: DuplicateGroup[]
  more: number
  merges: Array<{ id: string; clientId: string; kept: string; removed: string; by: string; at: string }>
}

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

export default function DuplicateClientsPage() {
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
          <Link href="/clients" className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700"><ArrowLeft className="w-3.5 h-3.5" aria-hidden />Clients</Link>
          <h1 className="mt-1 text-2xl font-semibold text-gray-900 flex items-center gap-2"><Merge className="w-5 h-5 text-gray-400" aria-hidden />Duplicate clients</h1>
          <p className="mt-1 text-sm text-gray-500 max-w-2xl">
            Clients with the same email or phone number. Choose the record to keep: the chats, requests, quotes and bookings of the other one move to it.
          </p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 space-y-4">
        {!isAdmin ? (!tenantLoading && <p className="text-sm text-gray-600">Only owners and admins can merge clients.</p>)
          : failed ? <LoadError what="the duplicate clients" onRetry={load} />
            : !data ? <p role="status" className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin" aria-hidden />Loading…</p> : (
              <>
                {data.groups.length === 0 && <p className="rounded-lg border border-gray-200 bg-white px-4 py-8 text-center text-sm text-gray-600">No duplicates found.</p>}
                {data.groups.map(g => <Group key={g.clients.map(c => c.id).join()} group={g} onDone={load} />)}
                {data.more > 0 && <p className="text-sm text-gray-500">{data.more} more will show when these are done.</p>}
                {data.merges.length > 0 && (
                  <section className="rounded-lg border border-gray-200 bg-white">
                    <h2 className="px-4 py-3 text-sm font-semibold text-gray-900 border-b border-gray-100">Merged before</h2>
                    <ul className="divide-y divide-gray-100">
                      {data.merges.map(m => (
                        <li key={m.id} className="px-4 py-2.5 text-sm text-gray-700 break-words">
                          {m.removed} was merged into <Link href={`/clients/${m.clientId}`} className="text-primary-700 hover:underline">{m.kept}</Link>
                          <span className="text-xs text-gray-500"> · {m.by}, {day(m.at)}</span>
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
  const { confirm } = useConfirmDialog()
  const [keep, setKeep] = useState(group.clients[0].id)
  const [busy, setBusy] = useState(false)
  const kept = group.clients.find(c => c.id === keep) ?? group.clients[0]
  const others = group.clients.filter(c => c.id !== kept.id)

  const send = async (body: object) => {
    const res = await fetch('/api/clients/duplicates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const json = await res.json().catch(() => ({}))
    if (!json.success) throw new Error(json.error || 'Could not save')
  }
  const run = async (work: () => Promise<void>, done: string) => {
    setBusy(true)
    try { await work(); showToast('success', done) }
    catch (e) { showToast('error', e instanceof Error ? e.message : 'Could not save') }
    finally { await onDone(); setBusy(false) }
  }

  const merge = async (gone: DuplicateClient) => {
    const ok = await confirm({
      title: 'Merge these two records?',
      message: `Everything of "${gone.name}" (${gone.email || gone.phone || 'no contact'}) moves to "${kept.name}" (${kept.email || kept.phone || 'no contact'}), and the first record is removed. This cannot be undone.`,
      confirmText: 'Merge', variant: 'warning',
    })
    if (ok) await run(() => send({ keep: kept.id, remove: gone.id }), `Merged into ${kept.name}`)
  }

  return (
    <section className="rounded-lg border border-gray-200 bg-white" aria-label={`${group.why}: ${group.clients.map(c => c.name).join(', ')}`}>
      <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-gray-900">{group.why}</h2>
        <button type="button" disabled={busy} onClick={() => void run(() => send({ different: group.clients.map(c => c.id) }), 'Noted. They are not suggested again')} className="text-sm text-gray-600 hover:text-gray-900 hover:underline disabled:opacity-50">
          They are different people
        </button>
      </div>
      <ul className="divide-y divide-gray-100">
        {group.clients.map(c => (
          <li key={c.id} className="px-4 py-3 flex flex-wrap items-start gap-3">
            <label className="flex items-start gap-3 flex-1 min-w-[14rem] cursor-pointer">
              <input type="radio" name={`keep-${group.clients[0].id}`} checked={c.id === kept.id} disabled={busy} onChange={() => setKeep(c.id)} className="mt-1 accent-primary-600" />
              <span className="min-w-0 text-sm">
                <span className="font-medium text-gray-900 break-words">{c.name}</span>
                {c.id === kept.id && <span className="ml-2 px-2 py-0.5 rounded-full bg-primary-50 text-xs font-medium text-primary-700 whitespace-nowrap">Keep this one</span>}
                <span className="block text-gray-600 break-words">{[...new Set([c.email, c.phone, c.whatsapp].filter(Boolean))].join(' · ') || 'No email or phone'}</span>
                <span className="block text-xs text-gray-500">
                  {clientStageLabel(c.status)} · added {day(c.createdAt)} · {plural(c.bookings, 'booking')}, {plural(c.quotes, 'quote')}, {plural(c.chats, 'chat')}
                </span>
              </span>
            </label>
            <div className="flex items-center gap-3">
              <Link href={`/clients/${c.id}`} target="_blank" className="text-sm text-gray-600 hover:underline">Open</Link>
              {c.id !== kept.id && (
                <button type="button" disabled={busy} onClick={() => void merge(c)} className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50">
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <Merge className="w-4 h-4" aria-hidden />}
                  {others.length > 1 ? 'Merge this one' : 'Merge'}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
