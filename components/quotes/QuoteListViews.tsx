'use client'
// The Quotes lists (B2C and B2B): status tabs, view switch, and the Table,
// Cards and Compact views. Each list turns its quotes into QuoteRow, so the
// two look and work the same.

import type { ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { StatusButtons, ViewButtons, useListPrefs } from '@/components/list/ListControls'
import { TierBadge } from '@/components/vocabulary'
import { useQuoteWords } from '@/components/quotes/useQuoteWords'
import { msg } from '@/lib/i18n/core'
import { QUOTE_STATUS_LABEL } from '@/lib/quotes/quote-status'
import type { ClientView } from '@/lib/clients/list-paging'
import { QUOTE_LIST_KEY } from '@/lib/quotes/list-view'

export interface QuoteRow {
  id: string
  href: string
  number: string
  status: string
  tier: string
  /** The client or partner; null when none. */
  who: string | null
  trip: string | null
  startDate: string | null
  createdAt: string | null
  /** Who travels, or the group sizes priced. */
  party: string
  /** All of it, when party is shortened. */
  partyInFull?: string
  /** The main price; null when there is none yet. */
  price: string | null
  /** The price for one person, in its own column. */
  each: string | null
  /** The line under the price on a card. */
  priceNote: string | null
  /** Small notes: which version, tour leader. */
  tags: string[]
  agent: string | null
}

export interface QuoteWords {
  who: string
  noWho: string
  party: string
  price: string
  /** Heading of the per-person column; leave out for no such column. */
  each?: string
}

const STATUS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700',
  sent: 'bg-blue-50 text-blue-700',
  viewed: 'bg-primary-100 text-primary-800',
  accepted: 'bg-green-100 text-green-800',
  rejected: 'bg-red-50 text-red-700',
  expired: 'bg-amber-100 text-amber-800',
}
const statusLabel = (s: string) => QUOTE_STATUS_LABEL[s] ?? s.charAt(0).toUpperCase() + s.slice(1)

const StatusPill = ({ status }: { status: string }) => {
  const { t } = useQuoteWords()
  return <span className={`inline-block shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[status] ?? STATUS.draft}`}>{t(statusLabel(status))}</span>
}
const Tags = ({ row }: { row: QuoteRow }) => (
  <>
    {row.tags.map(tag => <span key={tag} className="max-w-[60%] shrink-0 truncate rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700" title={tag}>{tag}</span>)}
  </>
)
const Missing = ({ children }: { children: ReactNode }) => <span className="font-normal text-gray-500">{children}</span>

export const useQuoteListPrefs = () => useListPrefs(QUOTE_LIST_KEY)

/** All, Draft, Sent…: each with its count; a click shows only those. */
export const StatusTabs = (p: { counts: Record<string, number>; value: string; onChange: (s: string) => void }) => {
  const { t } = useQuoteWords()
  return <StatusButtons {...p} what={msg('quotes')} labelOf={k => t(statusLabel(k))} />
}

export const QuoteViewSwitch = (p: { view: ClientView; onChange: (v: ClientView) => void }) => <ViewButtons {...p} what={msg('quotes')} />

export function QuoteList({ rows, view, words, selected, onSelect, selectAll }: {
  rows: QuoteRow[]
  view: ClientView
  words: QuoteWords
  selected: Set<string>
  onSelect: (id: string) => void
  /** The box that ticks every quote on this page. */
  selectAll: ReactNode
}) {
  const router = useRouter()
  const { t, day: dayOf } = useQuoteWords()
  const day = (d: string | null) => (d ? dayOf(d) : null)
  const NO_TRIP = t('No itinerary')
  const NO_DATE = t('No date')
  const NO_PRICE = t('No price')
  const byAgent = (row: QuoteRow) => (row.agent ? t('Drafted by {name} (AI agent)', { name: row.agent }) : null)
  const tick = (row: QuoteRow) => (
    <input type="checkbox" checked={selected.has(row.id)} onChange={() => onSelect(row.id)} onClick={e => e.stopPropagation()}
      className="block h-4 w-4 shrink-0 cursor-pointer rounded border-gray-300 text-primary-600 focus:ring-2 focus:ring-primary-500" aria-label={t('Select quote {number}', { number: row.number })} />
  )
  const th = 'whitespace-nowrap px-3 py-2.5 text-xs font-medium text-gray-600'

  if (view === 'table') {
    return (
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-left">
            <tr>
              <th className="w-10 py-2.5 pl-4 pr-1">{selectAll}</th>
              <th className={th}>{t('Quote')}</th>
              <th className={th}>{words.who}</th>
              <th className={th}>{t('Trip')}</th>
              <th className={th}>{t('Starts')}</th>
              <th className={th}>{words.party}</th>
              <th className={`${th} text-right`}>{words.price}</th>
              {words.each && <th className={`${th} hidden text-right 2xl:table-cell`}>{words.each}</th>}
              <th className={th}>{t('Status')}</th>
              <th className={th}>{t('Tier')}</th>
              <th className={`${th} hidden pr-4 min-[1700px]:table-cell`}>{t('Created')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map(row => (
              <tr key={row.id} onClick={() => router.push(row.href)} className={`cursor-pointer ${selected.has(row.id) ? 'bg-primary-50' : 'hover:bg-gray-50'}`}>
                <td className="py-2.5 pl-4 pr-1" onClick={e => e.stopPropagation()}>{tick(row)}</td>
                <td className="whitespace-nowrap px-3 py-2.5">
                  <Link href={row.href} onClick={e => e.stopPropagation()} className="font-medium text-gray-900 hover:text-primary-700">{row.number}</Link>
                </td>
                <td className="px-3 py-2.5 text-gray-900"><div className="max-w-[150px] truncate 2xl:max-w-[200px]" title={row.who ?? undefined}>{row.who ?? <Missing>{words.noWho}</Missing>}</div></td>
                <td className="px-3 py-2.5 text-gray-700">
                  <div className="flex max-w-[210px] items-center gap-1.5 min-[1440px]:max-w-[250px] min-[1700px]:max-w-[400px]">
                    <span className="min-w-0 truncate" title={row.trip ?? undefined}>{row.trip ?? <Missing>{NO_TRIP}</Missing>}</span>
                    <Tags row={row} />
                  </div>
                  {row.agent && <div className="text-xs text-gray-500">{byAgent(row)}</div>}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-gray-700">{day(row.startDate) ?? <Missing>{NO_DATE}</Missing>}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-gray-700" title={row.partyInFull}>{row.party}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-gray-900">{row.price ?? <Missing>{NO_PRICE}</Missing>}</td>
                {words.each && <td className="hidden whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-gray-600 2xl:table-cell">{row.each ?? '—'}</td>}
                <td className="px-3 py-2.5"><StatusPill status={row.status} /></td>
                <td className="whitespace-nowrap px-3 py-2.5"><TierBadge tier={row.tier} /></td>
                <td className="hidden whitespace-nowrap px-3 py-2.5 pr-4 tabular-nums text-gray-500 min-[1700px]:table-cell">{day(row.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  const pickPage = <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-gray-600">{selectAll} {t('Select this page')}</label>

  if (view === 'cards') {
    return (
      <div className="space-y-3">
        {pickPage}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map(row => (
            <div key={row.id} className={`flex gap-3 rounded-lg border p-4 ${selected.has(row.id) ? 'border-primary-500 bg-primary-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
              <div className="pt-0.5">{tick(row)}</div>
              <Link href={row.href} className="group flex min-w-0 flex-1 flex-col">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-gray-500">{row.number}</span>
                  <StatusPill status={row.status} />
                </span>
                <span className="mt-1 line-clamp-2 text-sm font-medium text-gray-900 group-hover:text-primary-700">{row.trip ?? <Missing>{NO_TRIP}</Missing>}</span>
                <span className="mt-0.5 truncate text-sm text-gray-600">{row.who ?? <Missing>{words.noWho}</Missing>}</span>
                <span className="mt-2 flex flex-wrap items-center gap-1.5"><TierBadge tier={row.tier} /><Tags row={row} /></span>
                {row.agent && <span className="mt-1 text-xs text-gray-500">{byAgent(row)}</span>}
                <span className="mt-auto flex items-end justify-between gap-2 pt-3">
                  <span className="text-xs text-gray-500">{row.startDate ? t('Starts {date}', { date: dayOf(row.startDate) }) : NO_DATE}</span>
                  <span className="text-right">
                    <span className="block text-base font-semibold tabular-nums text-gray-900">{row.price ?? <Missing>{NO_PRICE}</Missing>}</span>
                    {row.priceNote && <span className="block text-xs text-gray-500">{row.priceNote}</span>}
                  </span>
                </span>
              </Link>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {pickPage}
      <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
        {rows.map(row => (
          <li key={row.id} className={`flex items-center gap-3 px-4 ${selected.has(row.id) ? 'bg-primary-50' : 'hover:bg-gray-50'}`}>
            {tick(row)}
            <Link href={row.href} className="flex min-w-0 flex-1 items-center gap-3 py-1.5 text-sm">
              <span className="hidden w-24 shrink-0 text-xs text-gray-500 sm:block">{row.number}</span>
              <span className="min-w-0 flex-1 truncate">
                <span className="font-medium text-gray-900">{row.who ?? <Missing>{words.noWho}</Missing>}</span>
                <span className="text-gray-600"> · {row.trip ?? NO_TRIP}</span>
              </span>
              <span className="hidden w-24 shrink-0 text-right text-xs tabular-nums text-gray-500 md:block">{day(row.startDate) ?? NO_DATE}</span>
              <span className="hidden w-20 shrink-0 sm:block"><StatusPill status={row.status} /></span>
              <span className="w-28 shrink-0 text-right font-semibold tabular-nums text-gray-900">{row.price ?? <Missing>{NO_PRICE}</Missing>}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
