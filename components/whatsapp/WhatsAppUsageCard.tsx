'use client'
// Settings › WhatsApp: how many messages the company sent, by month and kind.
// Counts, not money: Meta and Twilio set the prices, by country.
import { useEffect, useState } from 'react'
import { BarChart3, Loader2 } from 'lucide-react'
import { usageMonths, type UsageMonth } from '@/lib/whatsapp-usage'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'

const COLUMNS: Array<[keyof Omit<UsageMonth, 'month'>, string]> = [
  ['replies', msg('Replies')], ['utility', msg('Trip templates')], ['marketing', msg('Marketing templates')], ['other', msg('Other')], ['total', msg('Total')], ['charged', msg('Charged by Meta')], ['failed', msg('Not delivered')],
]

export default function WhatsAppUsageCard() {
  const { t, date, language, locale } = useI18n()
  const [months, setMonths] = useState<UsageMonth[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    fetch('/api/settings/whatsapp-usage').then(r => r.json())
      .then(j => (j?.success ? setMonths(usageMonths(j.data.rows)) : setError(j?.error || msg('Could not load'))))
      .catch(() => setError(msg('Could not load')))
  }, [])

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
      <div className="flex items-center gap-2 mb-2">
        <BarChart3 className="w-4 h-4 text-gray-500" />
        <h2 className="text-sm font-semibold text-gray-900">{t('Messages sent')}</h2>
      </div>
      <p className="text-xs text-gray-600 mb-3">
        {t('Replies go within 24 hours of somebody’s message; templates go after. Meta says which it charges for, only on a number connected to Meta. Twilio adds its own fee for each message on its numbers.')}
      </p>
      {error ? <p className="text-sm text-red-700">{t(error)}</p>
        : !months ? <div className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> {t('Loading…')}</div>
        : months.length === 0 ? <p className="text-sm text-gray-500">{t('No messages in the last six months.')}</p>
        : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs text-gray-600">
                  <th scope="col" className="py-2 pr-3 font-medium">{t('Month')}</th>
                  {COLUMNS.map(([key, label]) => <th key={key} scope="col" className="px-2 py-2 text-right font-medium">{t(label)}</th>)}
                </tr>
              </thead>
              <tbody>
                {months.map(m => (
                  <tr key={m.month} className="border-b border-gray-100 last:border-0">
                    <th scope="row" className="whitespace-nowrap py-2 pr-3 text-left font-normal text-gray-800">
                      {date(m.month.slice(0, 10), { month: 'short', year: 'numeric' })}
                    </th>
                    {COLUMNS.map(([key]) => <td key={key} className={`px-2 py-2 text-right tabular-nums ${key === 'total' ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>{m[key].toLocaleString(language === 'en' ? 'en-US' : locale)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </div>
  )
}
