'use client'
// The Bookings list's Table, Cards and Compact views.

import type { ReactNode } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { msg } from '@/lib/i18n/core'
import type { ClientView } from '@/lib/clients/list-paging'

export interface BookingRow {
  id: string
  number: string
  status: string
  /** A deposit that is only partly in. */
  partPaid: boolean
  /** "EUR 50.00 short of the deposit". */
  note: string | null
  who: string | null
  trip: string | null
  dates: string | null
  travellers: number
  total: string | null
  paid: string | null
  /** 0 to 100. */
  paidPercent: number
  /** B2C, B2B, or Direct when no quote is behind it. */
  kind: string
}

const STATUS: Record<string, { label: string; cls: string }> = {
  pending_deposit: { label: msg('Pending Deposit'), cls: 'bg-amber-100 text-amber-800' },
  confirmed: { label: msg('Confirmed'), cls: 'bg-blue-50 text-blue-700' },
  paid_full: { label: msg('Paid in Full'), cls: 'bg-green-100 text-green-800' },
  in_progress: { label: msg('In Progress'), cls: 'bg-primary-100 text-primary-800' },
  completed: { label: msg('Completed'), cls: 'bg-gray-100 text-gray-700' },
  cancelled: { label: msg('Cancelled'), cls: 'bg-red-50 text-red-700' },
}
export const bookingStatusLabel = (s: string): string => STATUS[s]?.label ?? s

const StatusPill = ({ row }: { row: BookingRow }) => {
  const { t } = useI18n()
  return (
  <span className={`inline-block shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${(STATUS[row.status] ?? STATUS.pending_deposit).cls}`}>
    {row.partPaid ? t('Deposit part paid') : t(bookingStatusLabel(row.status))}
  </span>
  )
}
const PaidBar = ({ row }: { row: BookingRow }) => (
  <span className="block h-1 w-full overflow-hidden rounded-full bg-gray-200" aria-hidden>
    <span className="block h-full rounded-full bg-green-600" style={{ width: `${row.paidPercent}%` }} />
  </span>
)
const Missing = ({ children }: { children: ReactNode }) => <span className="font-normal text-gray-500">{children}</span>
const NO_CLIENT = msg('No client')
const NO_TRIP = msg('No trip name')
const NO_DATES = msg('No dates')

export function BookingList({ rows, view }: { rows: BookingRow[]; view: ClientView }) {
  const { t, tn } = useI18n()
  const router = useRouter()
  const href = (row: BookingRow) => `/bookings/${row.id}`
  const th = 'whitespace-nowrap px-3 py-2.5 text-xs font-medium text-gray-600'

  if (view === 'table') {
    return (
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-left">
            <tr>
              <th className={`${th} pl-4`}>{t('Booking')}</th>
              <th className={th}>{t('Client')}</th>
              <th className={th}>{t('Trip')}</th>
              <th className={th}>{t('Travel dates')}</th>
              <th className={`${th} hidden min-[1700px]:table-cell`}>{t('Travellers')}</th>
              <th className={`${th} text-right`}>{t('Total')}</th>
              <th className={`${th} text-right`}>{t('Paid', undefined, 'client')}</th>
              <th className={th}>{t('Status')}</th>
              <th className={`${th} hidden pr-4 2xl:table-cell`}>{t('Type')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map(row => (
              <tr key={row.id} onClick={() => router.push(href(row))} className="cursor-pointer hover:bg-gray-50">
                <td className="whitespace-nowrap py-2.5 pl-4 pr-3">
                  <Link href={href(row)} onClick={e => e.stopPropagation()} className="font-medium text-gray-900 hover:text-primary-700">{row.number}</Link>
                </td>
                <td className="px-3 py-2.5 text-gray-900"><div className="max-w-[130px] truncate min-[1360px]:max-w-[150px] 2xl:max-w-[200px]" title={row.who ?? undefined}>{row.who ?? <Missing>{t(NO_CLIENT)}</Missing>}</div></td>
                <td className="px-3 py-2.5 text-gray-700"><div className="max-w-[120px] truncate min-[1360px]:max-w-[200px] min-[1440px]:max-w-[220px] min-[1700px]:max-w-[340px]" title={row.trip ?? undefined}>{row.trip ?? <Missing>{t(NO_TRIP)}</Missing>}</div></td>
                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-gray-700">{row.dates ?? <Missing>{t(NO_DATES)}</Missing>}</td>
                <td className="hidden px-3 py-2.5 text-gray-700 min-[1700px]:table-cell">{row.travellers}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-gray-900">{row.total ?? <Missing>{t('No price')}</Missing>}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-gray-700">
                  <div className="ml-auto w-fit min-w-[90px]">{row.paid}<PaidBar row={row} /></div>
                </td>
                <td className="px-3 py-2.5">
                  <StatusPill row={row} />
                  {row.note && <div className="mt-0.5 max-w-[130px] text-xs leading-tight text-amber-800">{row.note}</div>}
                </td>
                <td className="hidden px-3 py-2.5 pr-4 text-gray-500 2xl:table-cell">{row.kind}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  if (view === 'cards') {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map(row => (
          <Link key={row.id} href={href(row)} className="group flex min-w-0 flex-col rounded-lg border border-gray-200 bg-white p-4 hover:border-gray-300">
            <span className="flex items-center justify-between gap-2">
              <span className="truncate text-xs text-gray-500">{row.number} · {row.kind}</span>
              <StatusPill row={row} />
            </span>
            <span className="mt-1 line-clamp-2 text-sm font-medium text-gray-900 group-hover:text-primary-700">{row.trip ?? <Missing>{t(NO_TRIP)}</Missing>}</span>
            <span className="mt-0.5 truncate text-sm text-gray-600">{row.who ?? <Missing>{t(NO_CLIENT)}</Missing>}</span>
            <span className="mt-1 text-xs text-gray-500">{row.dates ?? t(NO_DATES)} · {tn(row.travellers, { one: '{count} traveller', other: '{count} travellers' })}</span>
            <span className="mt-auto block pt-3">
              <span className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="text-xs tabular-nums text-gray-600">{t('Paid {amount}', { amount: row.paid ?? '' })}</span>
                <span className="text-base font-semibold tabular-nums text-gray-900">{row.total ?? <Missing>{t('No price')}</Missing>}</span>
              </span>
              <PaidBar row={row} />
              {row.note && <span className="mt-1.5 block text-xs text-amber-800">{row.note}</span>}
            </span>
          </Link>
        ))}
      </div>
    )
  }

  return (
    <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
      {rows.map(row => (
        <li key={row.id}>
          <Link href={href(row)} className="flex items-center gap-3 px-4 py-1.5 text-sm hover:bg-gray-50">
            <span className="hidden w-28 shrink-0 text-xs text-gray-500 sm:block">{row.number}</span>
            <span className="min-w-0 flex-1 truncate">
              <span className="font-medium text-gray-900">{row.who ?? <Missing>{t(NO_CLIENT)}</Missing>}</span>
              <span className="text-gray-600"> · {row.trip ?? t(NO_TRIP)}</span>
            </span>
            <span className="hidden w-48 shrink-0 text-right text-xs tabular-nums text-gray-500 md:block">{row.dates ?? t(NO_DATES)}</span>
            <span className="hidden w-32 shrink-0 sm:block"><StatusPill row={row} /></span>
            <span className="w-28 shrink-0 text-right font-semibold tabular-nums text-gray-900">{row.total ?? <Missing>{t('No price')}</Missing>}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
