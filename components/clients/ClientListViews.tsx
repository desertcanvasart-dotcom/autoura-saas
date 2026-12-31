'use client'
// The Clients page's Cards and Compact views, its view switch and its page
// bar (lib/clients/list-paging). The Table view stays in the page.

import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import Link from 'next/link'
import { Star, Table2, LayoutGrid, List, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Mail, Phone } from 'lucide-react'
import { clientStageBadge } from '@/lib/client-stage'
import { useClientWords } from '@/components/clients/useClientWords'
import { PAGE_SIZES, pageNumbers, type ClientView } from '@/lib/clients/list-paging'

export interface ListClient {
  id: string
  client_code: string | null
  full_name: string | null
  email: string | null
  phone: string | null
  nationality: string | null
  client_type: string | null
  vip_status: boolean | null
  status: string | null
  total_bookings_count: number | null
  total_revenue_generated: number | null
}

type Source = { label: string; icon: string; color: string } | null

export const initials = (name: string | null) => name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'CL'

export function ViewSwitch({ view, onChange }: { view: ClientView; onChange: (v: ClientView) => void }) {
  const { t } = useI18n()
  const items: Array<[ClientView, string, typeof Table2]> = [['table', t('Table'), Table2], ['cards', t('Cards'), LayoutGrid], ['compact', t('Compact'), List]]
  return (
    <div className="inline-flex shrink-0 rounded-lg border border-gray-300 bg-white p-0.5 shadow-sm" role="group" aria-label={t('How clients are shown')}>
      {items.map(([v, label, Icon]) => (
        <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={view === v} title={label}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm ${view === v ? 'bg-primary-50 text-primary-700 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}>
          <Icon className="h-4 w-4" /><span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  )
}

export function ClientCards({ clients, currency, sourceOf, onDelete }: {
  clients: ListClient[]; currency: string; sourceOf: (c: ListClient) => Source; onDelete: (c: ListClient) => void
}) {
  const { t, stage, amount, bookingCount } = useClientWords()
  return (
    <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
      {clients.map(c => {
        const source = sourceOf(c)
        return (
          <div key={c.id} className="flex flex-col rounded-lg border border-gray-200 bg-white p-4 hover:border-primary-300 hover:shadow-sm transition">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-100">
                <span className="text-xs font-semibold text-primary-600">{initials(c.full_name)}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Link href={`/clients/${c.id}`} className="truncate text-sm font-semibold text-gray-900 hover:text-primary-600">{c.full_name || t('Unnamed client')}</Link>
                  {c.vip_status && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-500" aria-label={t('VIP')} />}
                </div>
                <div className="text-xs text-gray-500">{[c.client_code, c.nationality].filter(Boolean).join(' · ')}</div>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${clientStageBadge(c.status)}`}>{stage(c.status)}</span>
            </div>
            <div className="mt-3 space-y-1 text-xs text-gray-600">
              {c.email && <div className="flex items-center gap-1.5 truncate"><Mail className="h-3.5 w-3.5 shrink-0 text-gray-400" /><span className="truncate">{c.email}</span></div>}
              {c.phone && <div className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 shrink-0 text-gray-400" />{c.phone}</div>}
              {source && <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${source.color}`}><span>{source.icon}</span>{t(source.label)}</span>}
            </div>
            <div className="mt-3 flex items-end justify-between border-t border-gray-100 pt-3">
              <div>
                <div className="text-sm font-semibold text-green-600">{c.total_revenue_generated == null ? '—' : amount(c.total_revenue_generated, currency)}</div>
                <div className="text-xs text-gray-500">{bookingCount(c.total_bookings_count ?? 0)}</div>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Link href={`/clients/${c.id}`} className="font-medium text-primary-600 hover:text-primary-800">{t('View')}</Link>
                <span className="text-gray-300">|</span>
                <Link href={`/clients/${c.id}/edit`} className="font-medium text-gray-600 hover:text-gray-800">{t('Edit')}</Link>
                <span className="text-gray-300">|</span>
                <button type="button" onClick={() => onDelete(c)} className="font-medium text-red-600 hover:text-red-800">{t('Delete')}</button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function ClientCompact({ clients, currency }: { clients: ListClient[]; currency: string }) {
  const { t, stage, amount, bookingCount } = useClientWords()
  return (
    <ul className="divide-y divide-gray-100">
      {clients.map(c => (
        <li key={c.id}>
          <Link href={`/clients/${c.id}`} className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-gray-50">
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="truncate font-medium text-gray-900">{c.full_name || t('Unnamed client')}</span>
              {c.vip_status && <Star className="h-3 w-3 shrink-0 fill-amber-500 text-amber-500" aria-label={t('VIP')} />}
            </span>
            <span className={`hidden shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold sm:inline ${clientStageBadge(c.status)}`}>{stage(c.status)}</span>
            <span className="hidden w-56 truncate text-xs text-gray-500 md:block">{c.phone || c.email || '—'}</span>
            <span className="hidden w-20 shrink-0 text-right text-xs text-gray-500 sm:block">{bookingCount(c.total_bookings_count ?? 0)}</span>
            <span className="w-24 shrink-0 text-right text-xs font-semibold text-green-600">{c.total_revenue_generated == null ? '—' : amount(c.total_revenue_generated, currency)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function PageBar({ page, pages, first, last, total, pageSize, onPage, onPageSize, what = msg('Clients'), frame = 'border-t border-gray-200' }: {
  page: number; pages: number; first: number; last: number; total: number; pageSize: number
  onPage: (p: number) => void; onPageSize: (n: number) => void
  /** For the page-size label: "Clients per page". */
  what?: string
  frame?: string
}) {
  const { t } = useI18n()
  const btn = 'inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-sm disabled:opacity-40 disabled:cursor-default'
  return (
    <div className={`flex flex-col items-center justify-between gap-3 px-4 py-3 sm:flex-row ${frame}`}>
      <div className="flex items-center gap-2 text-sm text-gray-600">
        <span>{t('Showing {first}–{last} of {total}', { first, last, total })}</span>
        <span className="text-gray-300">·</span>
        <label className="flex items-center gap-1.5">
          <select value={pageSize} onChange={e => onPageSize(Number(e.target.value))} aria-label={t('{what} per page', { what: t(what) })}
            className="rounded-md border border-gray-300 px-1.5 py-1 text-sm">
            {PAGE_SIZES.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
          {t('per page')}
        </label>
      </div>
      {pages > 1 && (
        <nav className="flex items-center gap-1" aria-label={t('Pages')}>
          <button type="button" className={`${btn} border-gray-300 text-gray-600 hover:bg-gray-50`} onClick={() => onPage(1)} disabled={page === 1} aria-label={t('First page')}><ChevronsLeft className="h-4 w-4" /></button>
          <button type="button" className={`${btn} border-gray-300 text-gray-600 hover:bg-gray-50`} onClick={() => onPage(page - 1)} disabled={page === 1} aria-label={t('Previous page')}><ChevronLeft className="h-4 w-4" /></button>
          {pageNumbers(page, pages).map(n => (
            <button key={n} type="button" onClick={() => onPage(n)} aria-current={n === page ? 'page' : undefined}
              className={`${btn} ${n === page ? 'border-primary-600 bg-primary-600 text-white' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>{n}</button>
          ))}
          <button type="button" className={`${btn} border-gray-300 text-gray-600 hover:bg-gray-50`} onClick={() => onPage(page + 1)} disabled={page === pages} aria-label={t('Next page')}><ChevronRight className="h-4 w-4" /></button>
          <button type="button" className={`${btn} border-gray-300 text-gray-600 hover:bg-gray-50`} onClick={() => onPage(pages)} disabled={page === pages} aria-label={t('Last page')}><ChevronsRight className="h-4 w-4" /></button>
        </nav>
      )}
    </div>
  )
}
