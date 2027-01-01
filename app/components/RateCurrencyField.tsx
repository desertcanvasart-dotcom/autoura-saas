'use client'

// ============================================
// Per-rate currency — the shared form field (P3)
// ============================================
// One selector for every rate form: which currency THIS rate's amounts are
// stored in. Empty selection = the agency's rates currency
// (tenants.rates_currency, EUR when unset) — what the engine reads a row with
// no rate_currency as (lib/rates/run-currency.ts). The pricing engine converts a copy at the fetch
// boundary (lib/rates/rate-currency.ts); the stored amounts never change.

import { SUPPORTED_CURRENCIES } from '@/lib/currency'
import { useTenant } from '@/app/contexts/TenantContext'
import { useI18n } from '@/components/i18n/LanguageProvider'

export const RATE_CURRENCIES = SUPPORTED_CURRENCIES

/**
 * Build the save-payload fragment. The key is included ONLY when the user
 * picked a currency or is clearing one that was loaded — so a form running
 * against a database without migration 295 sends nothing new at all
 * (deploy-order safety).
 */
export function rateCurrencyPatch(
  selected: string | null | undefined,
  loaded: string | null | undefined
): { rate_currency?: string | null } {
  const sel = selected || null
  const had = loaded || null
  if (sel === null && had === null) return {}
  return { rate_currency: sel }
}

/** Small badge for list rows priced in a non-default currency. */
export function rateCurrencyBadge(currency: string | null | undefined): string | null {
  return currency && currency !== 'EUR' ? currency : null
}

interface RateCurrencyFieldProps {
  value: string
  onChange: (value: string) => void
  className?: string
  compact?: boolean
}

export default function RateCurrencyField({ value, onChange, className, compact }: RateCurrencyFieldProps) {
  const { t } = useI18n()
  // The blank choice read "EUR (default)" and left EUR out of the list, while
  // blank means the AGENCY's currency: an EGP agency could not tag a EUR
  // contract as EUR, and picking "EUR (default)" stored it as EGP.
  const { tenant } = useTenant()
  const agencyCurrency = (tenant as { rates_currency?: string | null } | null)?.rates_currency || 'EUR'
  return (
    <div className={className}>
      <label className="block text-xs font-medium text-gray-600 mb-1">
        {t('Rate currency')}
      </label>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
      >
        <option value="">{t('{currency} (your rates currency)', { currency: agencyCurrency })}</option>
        {RATE_CURRENCIES.filter(c => c !== agencyCurrency).map(c => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
      {!compact && (
        <p className="mt-1 text-xs text-gray-400">
          {t('The currency these amounts are entered in. Stored as entered; pricing converts automatically.')}
        </p>
      )}
    </div>
  )
}
