'use client'

// The partner's price at each group size, one line per size.

import { Card } from '@/components/quotes/QuotePageParts'
import { useQuoteWords } from '@/components/quotes/useQuoteWords'
import { isOnRequest, listedSizes, ON_REQUEST, pricedSizes, type PriceTable } from '@/lib/quotes/price-table'

export default function PricingTable({ pricingTable, currency = 'EUR', tourLeaderIncluded = false }: {
  pricingTable: PriceTable
  currency: string
  tourLeaderIncluded?: boolean
}) {
  const { t, amount } = useQuoteWords()
  const priced = pricedSizes(pricingTable)
  if (priced.length === 0) {
    return <Card title={t('Price by group size')}><p className="text-sm text-gray-500">{t('No pricing data available')}</p></Card>
  }

  // The comparison is between prices: a size on request has none.
  const first = priced[0], last = priced[priced.length - 1]
  const saving = Math.round(((pricingTable[first].pp - pricingTable[last].pp) / pricingTable[first].pp) * 100)

  return (
    <Card
      title={t('Price by group size')}
      actions={saving > 0 && <span className="text-xs text-gray-500">{t('{percent}% less per person at {last} than at {first}', { percent: saving, last, first })}</span>}
    >
      <div className="-mx-4 overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-y border-gray-200 bg-gray-50 text-xs text-gray-600">
              <th scope="col" className="px-4 py-2 text-left font-medium">{t('Travellers')}</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">{t('Per person')}</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">{t('Total')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {listedSizes(pricingTable).map(pax => {
              const row = pricingTable[pax]
              const asked = isOnRequest(row)
              return (
                <tr key={pax}>
                  <th scope="row" className="px-4 py-2 text-left font-medium text-gray-900">
                    {pax}{tourLeaderIncluded && <span className="font-normal text-gray-500"> {t('+ leader')}</span>}
                  </th>
                  <td className={`px-4 py-2 text-right ${asked ? 'text-gray-500' : 'font-semibold text-gray-900'}`}>{asked ? t(ON_REQUEST) : amount(row.pp, currency)}</td>
                  <td className="px-4 py-2 text-right text-gray-700">{asked ? '–' : amount(row.total, currency)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {tourLeaderIncluded && (
        <p className="mt-3 text-xs text-gray-500">{t('All prices include one tour leader free of charge. The cost is shared by the paying travellers.')}</p>
      )}
    </Card>
  )
}
